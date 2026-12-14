from pathlib import Path
import os
import re
import json
import io
import html
import base64
import binascii
import secrets
import time
import uuid
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
import smtplib
import ssl
import threading
import zipfile
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, quote, urlsplit
from urllib.request import Request, urlopen

from dotenv import load_dotenv
from flask import Flask, Response, jsonify, redirect, render_template, request, session, url_for, send_file

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "change-this-secret-key-before-deployment")
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = os.environ.get("COOKIE_SECURE", "false").lower() == "true"
app.config["MAX_CONTENT_LENGTH"] = 6 * 1024 * 1024
DRIVE_TOKEN_PATH = Path(os.environ.get("GOOGLE_DRIVE_TOKEN_PATH", BASE_DIR / ".google_drive_token.json"))
DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file"
QUIZ_CORRECT_ANSWERS = [1, 1, 2, 2, 1, 1, 0, 1, 2, 2, 2, 1, 2, 2, 2]
QUIZ_POINTS = [1] * 5 + [2] * 5 + [3] * 5
# India uses a fixed UTC+05:30 offset, so this remains reliable even on
# Windows Python installations that do not include the IANA tzdata package.
CHRISTMAS_TZ = timezone(timedelta(hours=5, minutes=30), name="IST")
CHRISTMAS_CRIB_OPENS = datetime(2026, 12, 8, tzinfo=CHRISTMAS_TZ)
CHRISTMAS_QUIZ_OPENS = datetime(2026, 12, 13, tzinfo=CHRISTMAS_TZ)
CHRISTMAS_CHALLENGE_CLOSES = datetime(2026, 12, 24, tzinfo=CHRISTMAS_TZ)
CHRISTMAS_RESULTS_VERIFY = datetime(2026, 12, 24, tzinfo=CHRISTMAS_TZ)
CHRISTMAS_RESULTS_PUBLISH = datetime(2026, 12, 25, tzinfo=CHRISTMAS_TZ)
CHRISTMAS_REWARDS_OPEN = datetime(2026, 12, 25, tzinfo=CHRISTMAS_TZ)


def christmas_event_state():
    now = datetime.now(CHRISTMAS_TZ)
    active = CHRISTMAS_CRIB_OPENS <= now < CHRISTMAS_CHALLENGE_CLOSES
    return {
        "now": now.isoformat(),
        "challenge_open": active,
        "crib_open": active and now >= CHRISTMAS_CRIB_OPENS,
        "quiz_open": active and now >= CHRISTMAS_QUIZ_OPENS,
        "wishes_open": True,
        "closed": now >= CHRISTMAS_CHALLENGE_CLOSES,
        "crib_opens_at": CHRISTMAS_CRIB_OPENS.isoformat(),
        "quiz_opens_at": CHRISTMAS_QUIZ_OPENS.isoformat(),
        "closes_at": CHRISTMAS_CHALLENGE_CLOSES.isoformat(),
        "verification_at": CHRISTMAS_RESULTS_VERIFY.isoformat(),
        "results_at": CHRISTMAS_RESULTS_PUBLISH.isoformat(),
    }


def supabase_data_request(endpoint, method="GET", data=None):
    """Use the server-only Supabase secret key for the Crib submissions table."""
    project_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    secret_key = os.environ.get("SUPABASE_SECRET_KEY", "")
    if not project_url or not secret_key:
        raise RuntimeError("Add SUPABASE_SECRET_KEY to .env and run supabase/crib_submissions.sql first.")
    headers = {"apikey": secret_key, "Accept": "application/json"}
    # New sb_secret keys authenticate through apikey alone. Legacy service_role
    # JWTs also need Authorization so PostgREST runs requests as service_role.
    if secret_key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {secret_key}"
    if data is not None:
        headers["Content-Type"] = "application/json"
        if method == "POST":
            headers["Prefer"] = "return=representation"
    req = Request(f"{project_url}/rest/v1/{endpoint}", data=data, headers=headers, method=method)
    try:
        with urlopen(req, timeout=30) as response:
            body = response.read()
            return json.loads(body.decode("utf-8")) if body else []
    except HTTPError as error:
        try:
            detail = json.loads(error.read().decode("utf-8"))
            message = detail.get("message") or detail.get("hint") or "Supabase could not save the Crib score."
        except (ValueError, UnicodeDecodeError, AttributeError):
            message = "Supabase could not save the Crib score."
        raise RuntimeError(message) from error
    except URLError as error:
        raise RuntimeError("Could not reach Supabase while saving the Crib score.") from error


def send_submission_notification(activity, display_name, score, details=""):
    """Send an owner-only completion notification; never fail the saved result."""
    host = os.environ.get("SMTP_HOST", "").strip()
    username = os.environ.get("SMTP_USERNAME", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "")
    recipient = os.environ.get("SUBMISSION_NOTIFY_EMAIL", "sathryx@gmail.com").strip()
    sender = os.environ.get("SMTP_FROM_EMAIL", username).strip()
    if not all((host, username, password, recipient, sender)):
        app.logger.info("Submission notification skipped: SMTP is not configured.")
        return False
    message = EmailMessage()
    safe_subject_name = re.sub(r"[\r\n]+", " ", str(display_name))[:80]
    message["Subject"] = f"SATHRYX Christmas · {activity} completed by {safe_subject_name}"
    message["From"] = sender
    message["To"] = recipient
    message.set_content(
        f"A participant completed the {activity}.\n\n"
        f"Name: {display_name}\nScore: {score}\n{details}\n\n"
        "This message was sent automatically by the SATHRYX Christmas website."
    )
    try:
        port = int(os.environ.get("SMTP_PORT", "587"))
        with smtplib.SMTP(host, port, timeout=8) as client:
            client.ehlo()
            client.starttls(context=ssl.create_default_context())
            client.ehlo()
            client.login(username, password)
            client.send_message(message)
        return True
    except (OSError, smtplib.SMTPException, ValueError):
        app.logger.exception("Could not send the SATHRYX submission notification email")
        return False


def queue_submission_notification(activity, display_name, score, details=""):
    thread = threading.Thread(
        target=send_submission_notification,
        args=(activity, display_name, score, details),
        daemon=True,
        name="sathryx-submission-email",
    )
    thread.start()


def _notify_completed_competition(user_id, display_name):
    try:
        rows = supabase_data_request(
            f"leaderboard_entries?select=crib_submitted,crib_score,quiz_submitted,quiz_score,total_score,crib_result_id&user_id=eq.{quote(user_id)}&limit=1"
        )
        result = rows[0] if rows else {}
        if result.get("crib_submitted") and result.get("quiz_submitted") and result.get("crib_score") is not None and result.get("quiz_score") is not None:
            crib_rows = supabase_data_request(
                f"crib_submissions?select=drive_url&id=eq.{quote(str(result.get('crib_result_id') or ''))}&limit=1"
            ) if result.get("crib_result_id") else []
            crib_link = f"\nCrib image: {crib_rows[0].get('drive_url')}" if crib_rows else ""
            queue_submission_notification(
                "Christmas Competition completed", display_name, f"{result['total_score']}/100",
                f"Crib score: {result['crib_score']}/100\nQuiz score: {result['quiz_score']}/30{crib_link}",
            )
    except RuntimeError:
        app.logger.exception("Could not check combined Christmas competition completion")


def notify_completed_competition(user_id, display_name):
    threading.Thread(
        target=_notify_completed_competition,
        args=(user_id, display_name),
        daemon=True,
        name="sathryx-competition-email",
    ).start()


def google_json_request(url, method="GET", data=None, access_token=None, content_type="application/json"):
    """Call Google APIs and preserve useful, non-secret error details for server logs."""
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = content_type
    if access_token:
        headers["Authorization"] = f"Bearer {access_token}"
    req = Request(url, data=data, headers=headers, method=method)
    try:
        with urlopen(req, timeout=45) as response:
            payload = response.read()
            return json.loads(payload.decode("utf-8")) if payload else {}
    except HTTPError as error:
        raw_body = error.read()
        detail = {}
        try:
            detail = json.loads(raw_body.decode("utf-8")) if raw_body else {}
        except (ValueError, UnicodeDecodeError):
            detail = {}

        # OAuth token errors use error="invalid_grant" (a string), while
        # Drive API errors usually use error={code, message, errors:[...] }.
        error_value = detail.get("error") if isinstance(detail, dict) else None
        if isinstance(error_value, dict):
            reason = error_value.get("status") or "google_api_error"
            error_items = error_value.get("errors") or []
            if isinstance(error_items, list) and error_items and isinstance(error_items[0], dict):
                reason = error_items[0].get("reason") or reason
            message = error_value.get("message") or detail.get("error_description") or "Google API request failed."
            code = error_value.get("code") or error.code
        elif isinstance(error_value, str):
            reason = error_value
            message = detail.get("error_description") or error_value
            code = error.code
        else:
            reason = "unknown_google_error"
            message = detail.get("error_description") or detail.get("message") or "Google API request failed."
            code = error.code

        # Log endpoint path and structured reason only; never log query tokens,
        # request bodies, Authorization headers, client secrets, or refresh tokens.
        try:
            endpoint = urlsplit(url).path
        except Exception:
            endpoint = "Google endpoint"
        app.logger.error("Google request failed: HTTP %s endpoint=%s reason=%s message=%s", code, endpoint, reason, message)
        raise RuntimeError(f"Google request failed (HTTP {code}, {reason}): {message}") from error
    except URLError as error:
        app.logger.exception("Network error contacting Google")
        raise RuntimeError("Could not reach Google. Check the Vercel function network and try again.") from error


def google_drive_oauth_configured():
    return bool(os.environ.get("GOOGLE_DRIVE_CLIENT_ID", "").strip() and os.environ.get("GOOGLE_DRIVE_CLIENT_SECRET", "").strip())


def save_drive_tokens(tokens):
    # A server refresh token is the durable credential in production. Access
    # tokens are short-lived, and Vercel's function filesystem is not persistent.
    if os.environ.get("GOOGLE_DRIVE_REFRESH_TOKEN"):
        return
    DRIVE_TOKEN_PATH.parent.mkdir(parents=True, exist_ok=True)
    DRIVE_TOKEN_PATH.write_text(json.dumps(tokens), encoding="utf-8")


def get_google_drive_token():
    # On Vercel, environment variables are the authoritative durable secret.
    # Always prefer them over a possibly stale file bundled with an old deploy.
    env_refresh_token = os.environ.get("GOOGLE_DRIVE_REFRESH_TOKEN", "").strip()
    if env_refresh_token:
        tokens = {
            "refresh_token": env_refresh_token,
            "scope": DRIVE_FILE_SCOPE,
            "email": os.environ.get("GOOGLE_DRIVE_OWNER_EMAIL", "sathryx@gmail.com").strip(),
        }
    else:
        tokens = {}
        if DRIVE_TOKEN_PATH.is_file():
            try:
                tokens = json.loads(DRIVE_TOKEN_PATH.read_text(encoding="utf-8"))
            except (OSError, ValueError) as error:
                raise RuntimeError("The saved Google Drive connection is unreadable. Configure GOOGLE_DRIVE_REFRESH_TOKEN in Vercel.") from error
    if not tokens:
        raise RuntimeError("Google Drive storage is not configured. Add GOOGLE_DRIVE_REFRESH_TOKEN to Vercel Environment Variables.")
    if not os.environ.get("GOOGLE_DRIVE_CLIENT_ID") or not os.environ.get("GOOGLE_DRIVE_CLIENT_SECRET"):
        raise RuntimeError("Google Drive OAuth is incomplete. Add GOOGLE_DRIVE_CLIENT_ID and GOOGLE_DRIVE_CLIENT_SECRET to Vercel.")
    if tokens.get("email", "").strip().lower() != os.environ.get("GOOGLE_DRIVE_OWNER_EMAIL", "sathryx@gmail.com").strip().lower():
        raise RuntimeError("The configured Google account does not match GOOGLE_DRIVE_OWNER_EMAIL.")
    if DRIVE_FILE_SCOPE not in tokens.get("scope", "").split():
        raise RuntimeError("Google Drive credentials need the drive.file scope. Re-authorize the server account with Drive file access.")
    if tokens.get("access_token") and tokens.get("expires_at", 0) > time.time() + 60:
        return tokens["access_token"]
    refresh_token = tokens.get("refresh_token")
    if not refresh_token:
        raise RuntimeError("Google Drive needs a server refresh token. Set GOOGLE_DRIVE_REFRESH_TOKEN.")
    response = google_json_request(
        "https://oauth2.googleapis.com/token", "POST",
        urlencode({
            "client_id": os.environ.get("GOOGLE_DRIVE_CLIENT_ID", ""),
            "client_secret": os.environ.get("GOOGLE_DRIVE_CLIENT_SECRET", ""),
            "refresh_token": refresh_token,
            "grant_type": "refresh_token",
        }).encode("utf-8"), content_type="application/x-www-form-urlencoded",
    )
    access_token = response.get("access_token")
    if not access_token:
        raise RuntimeError("Google OAuth did not return an access token. Check the refresh token and OAuth client ID/secret in Vercel.")
    tokens.update(response)
    tokens["refresh_token"] = refresh_token
    tokens["expires_at"] = time.time() + int(response.get("expires_in", 3600))
    save_drive_tokens(tokens)
    return access_token


def drive_api_request(path, method="GET", data=None, content_type="application/json", query="", upload=False):
    token = get_google_drive_token()
    base = "https://www.googleapis.com/upload/drive/v3/" if upload else "https://www.googleapis.com/drive/v3/"
    url = f"{base}{path}{'?' + query if query else ''}"
    return google_json_request(url, method, data, token, content_type)


def upload_crib_image(image_bytes, display_name):
    # Store everything submitted by the Crib editor in one named Drive folder.
    folder_query = quote("name = 'SATHRYX Christmas Cribs' and mimeType = 'application/vnd.google-apps.folder' and trashed = false")
    folders = drive_api_request("files", query=f"q={folder_query}&fields=files(id,name)&pageSize=10")
    folder_id = (folders.get("files") or [{}])[0].get("id")
    if not folder_id:
        folder = drive_api_request("files", "POST", json.dumps({
            "name": "SATHRYX Christmas Cribs",
            "mimeType": "application/vnd.google-apps.folder",
        }).encode("utf-8"), query="fields=id,name")
        folder_id = folder["id"]

    clean_name = re.sub(r"[^A-Za-z0-9_-]+", "-", display_name).strip("-")[:48] or "Christmas-Crib"
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    metadata = json.dumps({"name": f"{clean_name}-Christmas-Crib-{stamp}.jpg", "mimeType": "image/jpeg", "parents": [folder_id]}).encode("utf-8")
    boundary = f"sathryx-{secrets.token_hex(16)}"
    body = (
        f"--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n".encode("ascii")
        + metadata + f"\r\n--{boundary}\r\nContent-Type: image/jpeg\r\n\r\n".encode("ascii")
        + image_bytes + f"\r\n--{boundary}--\r\n".encode("ascii")
    )
    uploaded = drive_api_request(
        "files", "POST", body, f"multipart/related; boundary={boundary}",
        "uploadType=multipart&fields=id,name,webViewLink", upload=True,
    )
    file_id = uploaded["id"]
    # Public read access is necessary for the requested Drive and social share links.
    try:
        drive_api_request(f"files/{quote(file_id)}/permissions", "POST", json.dumps({"type": "anyone", "role": "reader"}).encode("utf-8"), query="fields=id")
        link_sharing_enabled = True
    except RuntimeError:
        # Keep the image and score even when a managed Google account blocks public-link sharing.
        link_sharing_enabled = False
    return {"id": file_id, "name": uploaded.get("name", "Christmas Crib"), "url": uploaded.get("webViewLink") or f"https://drive.google.com/file/d/{file_id}/view", "link_sharing_enabled": link_sharing_enabled}


def evaluate_crib_image(image_bytes):
    """Score a Crib image with bounded retries and model fallback for transient Gemini errors."""
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("Gemini scoring is not configured yet. Add GEMINI_API_KEY to .env.")
    model = os.environ.get("GEMINI_MODEL", "gemini-3.6-flash").strip()
    fallback_model = os.environ.get("GEMINI_FALLBACK_MODEL", "gemini-3.5-flash-lite").strip()
    rubric = """Evaluate this Christmas Nativity crib scene fairly on five criteria scored 0-20 each: originality (distinctive arrangement and ideas); Nativity knowledge (visible figures and symbols thoughtfully reflect the Christmas story); devotional theme (reverence and care, without judging anyone's faith); visual composition (balance, readable placement, color and background use); craft and detail (care, effort and effective use of scene elements). Calibrate scores carefully: incomplete or very basic scenes may score below 75; a complete, readable, thoughtfully arranged scene should generally fall around 75-84; strong, polished work around 85-94; reserve 95-99 for genuinely exceptional originality, composition, detail and theme across nearly every criterion. Give 100 only for extraordinary work with no meaningful weakness. Do not inflate scores merely because all assets are present. Judge only visible design choices, do not infer the maker's beliefs, and do not penalize simple styles or particular denominations. Give warm, specific, constructive feedback that helps the creator improve. Return JSON with integer keys originality, nativity_knowledge, devotional_theme, visual_composition, craft_and_detail; feedback string; strengths array of up to 3 short observations; improvements array of up to 3 specific actionable suggestions."""
    payload = json.dumps({
        "contents": [{"parts": [
            {"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(image_bytes).decode("ascii")}},
            {"text": rubric},
        ]}],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
    }).encode("utf-8")

    models = []
    for candidate in (model, fallback_model):
        if candidate and candidate not in models:
            models.append(candidate)
    transient_statuses = {429, 500, 502, 503, 504}
    response = None
    last_message = "Gemini could not score this image with the available models. Please try again later."

    for model_index, candidate_model in enumerate(models):
        for attempt in range(3):
            req = Request(
                f"https://generativelanguage.googleapis.com/v1beta/models/{quote(candidate_model)}:generateContent",
                data=payload,
                headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                method="POST",
            )
            try:
                with urlopen(req, timeout=60) as result:
                    response = json.loads(result.read().decode("utf-8"))
                break
            except HTTPError as error:
                try:
                    detail = json.loads(error.read().decode("utf-8"))
                    message = detail.get("error", {}).get("message") or "Gemini evaluation failed."
                except (ValueError, UnicodeDecodeError, AttributeError):
                    message = "Gemini evaluation failed."
                last_message = message
                if error.code not in transient_statuses:
                    raise RuntimeError(message) from error
                if attempt < 2:
                    # Retry-After is advisory; cap it to avoid tying up a web worker.
                    try:
                        wait_seconds = min(8.0, max(1.0, float(error.headers.get("Retry-After", 2 ** attempt))))
                    except (TypeError, ValueError):
                        wait_seconds = float(2 ** attempt)
                    app.logger.warning(
                        "Gemini model %s returned HTTP %s; retry %s/2 in %.1fs",
                        candidate_model, error.code, attempt + 1, wait_seconds,
                    )
                    time.sleep(wait_seconds)
                    continue
                if model_index + 1 < len(models):
                    app.logger.warning(
                        "Gemini model %s remained unavailable after retries; falling back to %s",
                        candidate_model, models[model_index + 1],
                    )
                break
            except URLError as error:
                if attempt < 2:
                    wait_seconds = float(2 ** attempt)
                    app.logger.warning("Network error contacting Gemini; retry %s/2 in %.1fs", attempt + 1, wait_seconds)
                    time.sleep(wait_seconds)
                    continue
                raise RuntimeError("Could not reach Gemini after several attempts. Check your network connection.") from error
            except TimeoutError as error:
                if attempt < 2:
                    time.sleep(float(2 ** attempt))
                    continue
                raise RuntimeError("Gemini timed out after several attempts. Please try saving again shortly.") from error
        if response is not None:
            break

    if response is None:
        app.logger.error("Gemini scoring unavailable after all configured model attempts: %s", last_message)
        raise RuntimeError("Gemini scoring is temporarily unavailable after retries. Your Crib was not submitted; please try again shortly.")

    candidates = response.get("candidates") or []
    parts = (candidates[0].get("content") or {}).get("parts", []) if candidates else []
    text = "".join(part.get("text", "") for part in parts)
    try:
        parsed = json.loads(text)
    except ValueError as error:
        raise RuntimeError("Gemini returned an unreadable score. Please try saving again.") from error
    if not isinstance(parsed, dict):
        raise RuntimeError("Gemini returned an unreadable score. Please try saving again.")
    dimensions = ("originality", "nativity_knowledge", "devotional_theme", "visual_composition", "craft_and_detail")
    try:
        scores = {key: max(0, min(20, int(parsed.get(key, 0)))) for key in dimensions}
    except (TypeError, ValueError) as error:
        raise RuntimeError("Gemini returned an incomplete score. Please try saving again.") from error
    scores["total"] = sum(scores.values())
    scores["feedback"] = str(parsed.get("feedback", ""))[:600]
    scores["strengths"] = [str(value)[:180] for value in parsed.get("strengths", [])[:3] if isinstance(value, str)] if isinstance(parsed.get("strengths"), list) else []
    scores["improvements"] = [str(value)[:180] for value in parsed.get("improvements", [])[:3] if isinstance(value, str)] if isinstance(parsed.get("improvements"), list) else []
    return scores


class SupabaseAuthError(Exception):
    def __init__(self, message, status=400, code=""):
        super().__init__(message)
        self.status = status
        self.code = code


def supabase_auth_request(endpoint, payload):
    """Call Supabase Auth over HTTPS without importing the native SDK stack."""
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_PUBLISHABLE_KEY")
    if not url or not key:
        raise RuntimeError("Supabase is not configured. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.")
    request_url = f"{url.rstrip('/')}/auth/v1/{endpoint}"
    body = json.dumps(payload).encode("utf-8")
    req = Request(request_url, data=body, headers={
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }, method="POST")
    try:
        with urlopen(req, timeout=20) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        try:
            detail = json.loads(error.read().decode("utf-8"))
            if not isinstance(detail, dict):
                detail = {}
            message = detail.get("msg") or detail.get("message") or detail.get("error_description") or detail.get("error") or "Supabase authentication failed."
            code = detail.get("code") or detail.get("error") or ""
        except (ValueError, UnicodeDecodeError):
            message = "Supabase authentication failed."
            code = ""
        raise SupabaseAuthError(message, error.code, code) from error
    except URLError as error:
        raise RuntimeError("Could not reach Supabase. Check your network and SUPABASE_URL.") from error


def auth_error_message(error, context="login"):
    message = f"{error} {getattr(error, 'code', '')}".lower().replace("_", " ")
    if "already registered" in message or "user already exists" in message:
        return "An account with this email already exists. Please log in."
    if "invalid login credentials" in message or "invalid email or password" in message:
        return "Email or password is incorrect."
    if "email not confirmed" in message or "email not verified" in message:
        return "This email is not confirmed yet. Open the confirmation email from Supabase, then try logging in again."
    if "invalid api key" in message or "no api key" in message or "invalid jwt" in message:
        return "Supabase rejected the project key. Check SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in your .env file."
    if "rate limit" in message or getattr(error, "status", None) == 429:
        return "Too many attempts. Wait a few minutes, then try again."
    if getattr(error, "status", 0) >= 500:
        return "Supabase is temporarily unavailable. Please try again in a few minutes."
    if context == "login":
        return "Login was rejected. If you just created this account, confirm your email first. Otherwise check the email and password, then try again."
    return "We couldn't create the account. Check the details and try again."


def save_app_session(user):
    metadata = user.get("user_metadata") or {}
    email = user.get("email", "")
    name = str(metadata.get("name", "")).strip() or email.split("@")[0]
    session.clear()
    session.update(user_id=str(user["id"]), name=name, email=email)
    return {"ok": True, "logged_in": True, "name": name, "email": email}


@app.get("/")
def home():
    if "user_id" in session:
        return redirect(url_for("dashboard"))
    return render_template("index.html")


@app.get("/privacy")
def privacy_policy():
    return render_template("privacy.html")


@app.get("/terms")
def terms_and_policies():
    return render_template("terms.html")


@app.get("/dashboard")
def dashboard():
    if "user_id" not in session:
        return redirect(url_for("home"))
    name = session.get("name") or "Guest"
    return render_template("dashboard.html", name=name, initial=name[:1].upper(), event_state=christmas_event_state())


@app.get("/api/events/status")
def christmas_events_status():
    return jsonify({"ok": True, **christmas_event_state()})


@app.post("/api/christmas-wish")
def submit_christmas_wish():
    if "user_id" not in session:
        return jsonify({"ok": False, "message": "Please log in to send Santa your wish."}), 401
    payload = request.get_json(silent=True) or {}
    wish_text = str(payload.get("wish", "")).strip()
    if len(wish_text) < 3 or len(wish_text) > 1000:
        return jsonify({"ok": False, "message": "Write a wish between 3 and 1,000 characters."}), 400
    wish = {
        "user_id": session["user_id"],
        "display_name": session.get("name") or "Christmas friend",
        "wish_text": wish_text,
    }
    try:
        supabase_data_request("christmas_wishes", "POST", json.dumps(wish).encode("utf-8"))
    except (RuntimeError, HTTPError, URLError) as error:
        return jsonify({"ok": False, "message": f"Santa's mailbox is not ready. Run supabase/christmas_wishes.sql. Details: {error}"}), 503
    return jsonify({"ok": True, "message": "Your wish is safely on its way to Santa. May it bring you a little extra Christmas magic! ✨"})


@app.get("/crib")
def christmas_crib():
    if "user_id" not in session:
        return redirect(url_for("home"))
    if not christmas_event_state()["crib_open"]:
        return render_template("event_locked.html", name=session.get("name") or "Guest", event_name="Christmas Crib", open_at=CHRISTMAS_CRIB_OPENS.isoformat(), closed=christmas_event_state()["closed"])
    return render_template("crib.html", name=session.get("name") or "Guest", user_id=session["user_id"])


@app.get("/leaderboard")
def leaderboard_page():
    if "user_id" not in session:
        return redirect(url_for("home"))
    return render_template("leaderboard.html", name=session.get("name") or "Guest", user_id=session["user_id"])


@app.get("/rewards")
def rewards_page():
    if "user_id" not in session:
        return redirect(url_for("home"))
    return render_template("rewards.html", name=session.get("name") or "Guest", user_id=session["user_id"], rewards_open=datetime.now(CHRISTMAS_TZ) >= CHRISTMAS_REWARDS_OPEN, rewards_open_at=CHRISTMAS_REWARDS_OPEN.isoformat())


@app.get("/api/rewards/status")
def rewards_status():
    if "user_id" not in session:
        return jsonify({"ok": False, "message": "Please log in first."}), 401
    if datetime.now(CHRISTMAS_TZ) < CHRISTMAS_REWARDS_OPEN:
        return jsonify({"ok": True, "locked": True, "opens_at": CHRISTMAS_REWARDS_OPEN.isoformat()})
    try:
        query = f"leaderboard_entries?select=display_name,crib_submitted,crib_score,quiz_submitted,quiz_score,total_score&user_id=eq.{quote(session['user_id'])}&limit=1"
        rows = supabase_data_request(query)
        result = rows[0] if rows else {}
        complete = bool(result.get("crib_submitted") and result.get("quiz_submitted") and result.get("crib_score") is not None and result.get("quiz_score") is not None)
        return jsonify({"ok": True, "eligible": complete, "result": result})
    except RuntimeError as error:
        return jsonify({"ok": False, "message": f"Reward progress is unavailable. Run supabase/leaderboard.sql. Details: {error}"}), 503


@app.get("/rewards/certificate.svg")
def reward_certificate():
    return reward_svg_download("certificate")


@app.get("/rewards/sathryx-symbol.svg")
def reward_sathryx_symbol():
    return reward_svg_download("symbol")


def reward_svg_download(kind):
    if "user_id" not in session:
        return redirect(url_for("home"))
    if datetime.now(CHRISTMAS_TZ) < CHRISTMAS_REWARDS_OPEN:
        return "Christmas gifts open on December 25, 2026.", 403
    try:
        rows = supabase_data_request(f"leaderboard_entries?select=display_name,crib_submitted,crib_score,quiz_submitted,quiz_score,total_score&user_id=eq.{quote(session['user_id'])}&limit=1")
    except RuntimeError as error:
        return str(error), 503
    result = rows[0] if rows else {}
    if not (result.get("crib_submitted") and result.get("quiz_submitted") and result.get("crib_score") is not None and result.get("quiz_score") is not None):
        return "Complete both Christmas adventures to unlock your rewards.", 403
    name = html.escape(str(result.get("display_name") or session.get("name") or "Christmas Creator"))
    combined = result.get("total_score") or 0
    if kind == "certificate":
        artwork = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1100" viewBox="0 0 1600 1100"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#fff8e2"/><stop offset=".48" stop-color="#fff"/><stop offset="1" stop-color="#f6eaff"/></linearGradient><linearGradient id="gold"><stop stop-color="#b97816"/><stop offset=".5" stop-color="#ffe487"/><stop offset="1" stop-color="#c78a27"/></linearGradient><filter id="glow"><feGaussianBlur stdDeviation="12" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect width="1600" height="1100" fill="url(#bg)"/><rect x="35" y="35" width="1530" height="1030" rx="34" fill="none" stroke="url(#gold)" stroke-width="12"/><rect x="58" y="58" width="1484" height="984" rx="25" fill="none" stroke="#7755bc" stroke-width="2"/><text x="800" y="190" text-anchor="middle" font-family="Georgia,serif" font-size="36" letter-spacing="12" fill="#51478c">SATHRYX CHRISTMAS</text><text x="800" y="355" text-anchor="middle" font-family="Georgia,serif" font-size="82" font-weight="bold" fill="#223569">Certificate of Celebration</text><text x="800" y="465" text-anchor="middle" font-family="Arial,sans-serif" font-size="31" fill="#65708b">Awarded with joy to</text><text x="800" y="595" text-anchor="middle" font-family="Georgia,serif" font-size="75" font-style="italic" fill="#a54f91">{name}</text><path d="M350 640H1250" stroke="url(#gold)" stroke-width="4"/><text x="800" y="715" text-anchor="middle" font-family="Arial,sans-serif" font-size="27" fill="#445274">for completing the Christmas Crib and Wonder Quiz</text><text x="800" y="790" text-anchor="middle" font-family="Arial,sans-serif" font-size="25" fill="#7456b8">Combined festive score: {combined}/100</text><text x="800" y="900" text-anchor="middle" font-family="Georgia,serif" font-size="32" fill="#bb8b31">May the light of Christmas stay with you ✦</text><text x="800" y="985" text-anchor="middle" font-family="Arial,sans-serif" font-size="20" fill="#7e879d">SATHRYX · {datetime.now().year}</text></svg>'''
        filename = "sathryx-christmas-certificate.svg"
    else:
        artwork = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f6c84b"/><stop offset=".46" stop-color="#e85aa8"/><stop offset="1" stop-color="#7656e9"/></linearGradient><filter id="glow"><feGaussianBlur stdDeviation="18" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect width="1200" height="1200" rx="160" fill="#101e50"/><circle cx="600" cy="510" r="335" fill="none" stroke="url(#g)" stroke-width="18" filter="url(#glow)"/><path d="M342 700 440 350 600 615 760 350 858 700 760 700 724 525 600 720 476 525 440 700Z" fill="url(#g)"/><text x="600" y="890" text-anchor="middle" font-family="Georgia,serif" font-size="60" fill="#fff6d9">{name}</text><text x="600" y="970" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" letter-spacing="8" fill="#9ceaff">SATHRYX CHRISTMAS CREATOR</text></svg>'''
        filename = "sathryx-personalized-symbol.svg"
    return Response(artwork, mimetype="image/svg+xml", headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"})


@app.get("/rewards/ai-toolkit.zip")
def reward_ai_toolkit():
    if "user_id" not in session:
        return redirect(url_for("home"))
    if datetime.now(CHRISTMAS_TZ) < CHRISTMAS_REWARDS_OPEN:
        return "Christmas gifts open on December 25, 2026.", 403
    try:
        rows = supabase_data_request(f"leaderboard_entries?select=crib_submitted,crib_score,quiz_submitted,quiz_score&user_id=eq.{quote(session['user_id'])}&limit=1")
    except RuntimeError as error:
        return str(error), 503
    result = rows[0] if rows else {}
    if not (result.get("crib_submitted") and result.get("quiz_submitted") and result.get("crib_score") is not None and result.get("quiz_score") is not None):
        return "Complete both Christmas adventures to unlock your rewards.", 403
    toolkit = io.BytesIO()
    with zipfile.ZipFile(toolkit, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("SATHRYX_AI_Toolkit/START_HERE.txt", "SATHRYX AI TOOLKIT — FREE CREATIVE STARTER\n\nUse these prompts with the AI tools you already have access to. Check each tool's current terms and privacy settings before uploading personal images.\n\nIncluded: video prompts, photo prompts, a short-video storyboard, and a simple creator workflow. No paid subscription or purchase is included.\n")
        archive.writestr("SATHRYX_AI_Toolkit/video_prompts.txt", "CHRISTMAS VIDEO PROMPTS\n\n1. Create a 10-second gentle Christmas greeting: warm golden lights, a calm starry winter background, joyful and peaceful mood, no logos or text, vertical 9:16.\n2. Animate a still Nativity illustration with a very slow camera push, soft candlelight flicker and subtle star glow. Preserve the original figures and respectful tone.\n3. Make a 3-shot story: preparation, a small act of kindness, a joyful Christmas greeting. Keep each shot 3 seconds and use smooth transitions.\n\nTIP: Describe subject, setting, camera movement, lighting, mood, duration and aspect ratio.\n")
        archive.writestr("SATHRYX_AI_Toolkit/photo_prompts.txt", "CHRISTMAS PHOTO PROMPTS\n\n1. A bright family Christmas portrait with soft window light, natural expressions, warm cream and evergreen colors, uncluttered background.\n2. A festive tabletop still life with a tiny nativity scene, pine branches, warm fairy lights and a soft golden glow.\n3. A peaceful starry winter landscape framed by frosted pine, gentle snow and a luminous guiding star.\n\nKeep faces and hands natural. Avoid adding words or watermarks. Ask permission before using another person's photo.\n")
        archive.writestr("SATHRYX_AI_Toolkit/mini_storyboard.txt", "30-SECOND CREATOR STORYBOARD\n\n0–5s: A glowing star appears over a quiet winter night.\n5–12s: Show your Crib design; slowly pan across the details.\n12–20s: Share one Christmas fact or kindness idea from the quiz.\n20–26s: Add a personal greeting in your own voice.\n26–30s: Fade to a warm light and a simple Merry Christmas.\n\nExport a vertical 9:16 video for stories or a 16:9 version for a wide screen.\n")
    toolkit.seek(0)
    return send_file(toolkit, mimetype="application/zip", as_attachment=True, download_name="sathryx-ai-creative-toolkit.zip")


@app.get("/rewards/christmas-photo.webp")
def reward_christmas_photo():
    if "user_id" not in session:
        return redirect(url_for("home"))
    if datetime.now(CHRISTMAS_TZ) < CHRISTMAS_REWARDS_OPEN:
        return "Christmas gifts open on December 25, 2026.", 403
    try:
        rows = supabase_data_request(f"leaderboard_entries?select=crib_submitted,crib_score,quiz_submitted,quiz_score&user_id=eq.{quote(session['user_id'])}&limit=1")
    except RuntimeError as error:
        return str(error), 503
    result = rows[0] if rows else {}
    if not (result.get("crib_submitted") and result.get("quiz_submitted") and result.get("crib_score") is not None and result.get("quiz_score") is not None):
        return "Complete both Christmas adventures to unlock your rewards.", 403
    return send_file(BASE_DIR / "static/images/christmas-desktop.webp", mimetype="image/webp", as_attachment=True, download_name="sathryx-christmas-photo.webp")


@app.get("/rewards/greetings.txt")
def reward_christmas_greetings():
    if "user_id" not in session:
        return redirect(url_for("home"))
    if datetime.now(CHRISTMAS_TZ) < CHRISTMAS_REWARDS_OPEN:
        return "Christmas gifts open on December 25, 2026.", 403
    try:
        rows = supabase_data_request(f"leaderboard_entries?select=crib_submitted,crib_score,quiz_submitted,quiz_score&user_id=eq.{quote(session['user_id'])}&limit=1")
    except RuntimeError as error:
        return str(error), 503
    result = rows[0] if rows else {}
    if not (result.get("crib_submitted") and result.get("quiz_submitted") and result.get("crib_score") is not None and result.get("quiz_score") is not None):
        return "Complete both Christmas adventures to unlock your rewards.", 403
    greetings = """SATHRYX CHRISTMAS GREETING PACK\n\n1. Wishing you a Christmas filled with hope, peace and little moments of joy.\n2. May the light of the Christmas star guide your days with kindness.\n3. Merry Christmas! May your home be bright with laughter and love.\n4. Let us celebrate by sharing a little more kindness this season.\n5. Peace on earth, joy in every heart, and warmth around your table.\n6. May the Nativity story remind us that hope can begin in the simplest places.\n7. Sending you warm wishes for a joyful Christmas and a hopeful new year.\n8. The best Christmas moments are the ones we make brighter for someone else.\n9. A little wonder, a lot of love—have a beautiful Christmas.\n10. May your season sparkle with gratitude, friendship and new memories.\n\nMade for sharing by SATHRYX Christmas.\n"""
    return Response(greetings, mimetype="text/plain; charset=utf-8", headers={"Content-Disposition": 'attachment; filename="sathryx-christmas-greetings.txt"'})


def activity_rpc(function, activity, score=None, result_id=None):
    payload = {"p_user_id": session["user_id"], "p_display_name": session.get("name") or "Guest", "p_activity": activity}
    if function == "finish_activity":
        payload.update(p_score=score, p_result_id=result_id)
    return supabase_data_request(f"rpc/{function}", "POST", json.dumps(payload).encode("utf-8"))


def reconcile_deleted_crib(user_id):
    """Treat a Crib row or its saved leaderboard result as a completed submission."""
    encoded_id = quote(user_id)
    submissions = supabase_data_request(
        f"crib_submissions?select=id,display_name,drive_url,drive_file_id,total_score,scores,feedback,created_at&user_id=eq.{encoded_id}&order=created_at.asc&limit=1"
    )
    if submissions:
        submission = submissions[0]
        activity_rpc("finish_activity", "crib", submission.get("total_score"), submission.get("id"))
        return submission
    # The leaderboard can still contain the saved Crib response if the detailed
    # submission row is missing or an older deployment wrote only the summary.
    # Preserve that record as the account's one submission instead of clearing
    # it and allowing another save.
    leaderboard_rows = supabase_data_request(
        f"leaderboard_entries?select=display_name,crib_submitted,crib_in_progress,crib_score,crib_result_id,updated_at&user_id=eq.{encoded_id}&limit=1"
    )
    leaderboard = leaderboard_rows[0] if leaderboard_rows else {}
    if leaderboard.get("crib_submitted") or leaderboard.get("crib_score") is not None or leaderboard.get("crib_result_id"):
        return {
            "id": leaderboard.get("crib_result_id"),
            "display_name": leaderboard.get("display_name") or "Christmas creator",
            "total_score": leaderboard.get("crib_score"),
            "scores": {},
            "feedback": "Your Crib result is saved in the account leaderboard.",
            "created_at": leaderboard.get("updated_at"),
            "stored_in": "leaderboard_entries",
        }
    if leaderboard.get("crib_in_progress"):
        started_at = leaderboard.get("updated_at")
        try:
            started = datetime.fromisoformat(started_at.replace("Z", "+00:00"))
        except (AttributeError, TypeError, ValueError):
            started = datetime.now(timezone.utc)
        if datetime.now(timezone.utc) - started > timedelta(minutes=5):
            activity_rpc("release_activity", "crib")
            return None
        return {"in_progress": True, "updated_at": started_at}
    return None


@app.get("/api/crib/status")
def crib_status():
    if "user_id" not in session:
        return jsonify({"ok": False, "message": "Please log in first."}), 401
    try:
        submission = reconcile_deleted_crib(session["user_id"])
        project_url = os.environ.get("SUPABASE_URL", "")
        project_ref = (urlsplit(project_url).hostname or "").split(".")[0]
        return jsonify({"ok": True, "submitted": bool(submission and not submission.get("in_progress")), "in_progress": bool(submission and submission.get("in_progress")), "score": (submission or {}).get("total_score"), "submission": submission, "database_project": project_ref})
    except RuntimeError as error:
        return jsonify({"ok": False, "message": str(error)}), 503


@app.get("/api/leaderboard")
def leaderboard_data():
    if "user_id" not in session:
        return jsonify({"ok": False, "message": "Please log in first."}), 401
    try:
        rows = supabase_data_request("leaderboard_entries?select=user_id,display_name,crib_score,quiz_score,total_score,updated_at&crib_submitted=eq.true&quiz_submitted=eq.true&total_score=not.is.null&order=total_score.desc,updated_at.asc&limit=100")
        mine = supabase_data_request(f"leaderboard_entries?select=user_id,display_name,crib_score,quiz_score,total_score,crib_submitted,quiz_submitted&user_id=eq.{quote(session['user_id'])}&limit=1")
        if mine and mine[0].get("crib_submitted"):
            submission = reconcile_deleted_crib(session["user_id"])
            if not submission:
                mine = supabase_data_request(f"leaderboard_entries?select=user_id,display_name,crib_score,quiz_score,total_score,crib_submitted,quiz_submitted&user_id=eq.{quote(session['user_id'])}&limit=1")
                rows = supabase_data_request("leaderboard_entries?select=user_id,display_name,crib_score,quiz_score,total_score,updated_at&crib_submitted=eq.true&quiz_submitted=eq.true&total_score=not.is.null&order=total_score.desc,updated_at.asc&limit=100")
        entries = [{**row, "rank": index + 1, "is_current": row.get("user_id") == session["user_id"]} for index, row in enumerate(rows)]
        return jsonify({"ok": True, "entries": entries, "mine": mine[0] if mine else None})
    except RuntimeError as error:
        return jsonify({"ok": False, "message": f"Leaderboard storage is not ready. Run supabase/leaderboard.sql. Details: {error}"}), 503


@app.get("/quiz")
def christmas_quiz():
    if "user_id" not in session:
        return redirect(url_for("home"))
    name = session.get("name") or "Guest"
    state = christmas_event_state()
    if not state["quiz_open"]:
        return render_template("event_locked.html", name=name, event_name="Christmas Quiz", open_at=CHRISTMAS_QUIZ_OPENS.isoformat(), closed=state["closed"])
    return render_template("quiz.html", name=name, initial=name[:1].upper())


@app.post("/api/quiz/start")
def start_quiz_attempt():
    if "user_id" not in session:
        return jsonify({"ok": False, "message": "Please log in to start the quiz."}), 401
    if not christmas_event_state()["quiz_open"]:
        return jsonify({"ok": False, "locked": True, "message": "The Christmas Quiz opens on December 13, 2026."}), 403
    user_id = quote(session["user_id"])
    quiz_claimed = False
    try:
        active = supabase_data_request(f"quiz_attempts?select=id,warning_count,next_question,answers,total_score&user_id=eq.{user_id}&status=eq.in_progress&order=started_at.desc&limit=1")
        if active:
            attempt = active[0]
            session["quiz_attempt_id"] = attempt["id"]
            return jsonify({"ok": True, "attempt_id": attempt["id"], "warning_count": attempt.get("warning_count", 0), "next_question": attempt.get("next_question", 0), "answers": attempt.get("answers", []), "score": attempt.get("total_score", 0)})
        blocked = supabase_data_request(f"quiz_attempts?select=id&user_id=eq.{user_id}&status=eq.disqualified&limit=1")
        if blocked:
            return jsonify({"ok": False, "disqualified": True, "message": "This quiz attempt was disqualified after repeated focus changes. You can still review the learning notes from this attempt."}), 403
        claim = activity_rpc("claim_activity", "quiz")
        if not isinstance(claim, dict): claim = claim[0] if claim else {}
        if not claim.get("allowed"):
            return jsonify({"ok": False, "submitted": claim.get("reason") == "submitted", "message": "You have already completed the Christmas quiz." if claim.get("reason") == "submitted" else "Your quiz is already being started. Refresh this page in a moment."}), 409
        quiz_claimed = True
        attempt_id = str(uuid.uuid4())
        attempt = {
            "id": attempt_id,
            "user_id": session["user_id"],
            "display_name": session.get("name") or "Guest",
            "status": "in_progress",
            "warning_count": 0,
        }
        supabase_data_request("quiz_attempts", "POST", json.dumps(attempt).encode("utf-8"))
        session["quiz_attempt_id"] = attempt_id
        return jsonify({"ok": True, "attempt_id": attempt_id, "warning_count": 0, "next_question": 0, "answers": [], "score": 0})
    except RuntimeError as error:
        app.logger.exception("Could not start the Christmas quiz attempt")
        if quiz_claimed:
            try: activity_rpc("release_activity", "quiz")
            except RuntimeError: app.logger.exception("Could not release an incomplete quiz start")
        return jsonify({"ok": False, "message": f"Quiz score storage is not ready. Run supabase/quiz_attempts.sql in Supabase SQL Editor. Details: {error}"}), 503


@app.post("/api/quiz/answer")
def record_quiz_answer():
    if "user_id" not in session:
        return jsonify({"ok": False, "message": "Please log in first."}), 401
    if not christmas_event_state()["quiz_open"]:
        return jsonify({"ok": False, "locked": True, "message": "The Christmas Quiz is not open right now."}), 403
    payload = request.get_json(silent=True) or {}
    attempt_id = payload.get("attempt_id", "")
    question_number = payload.get("question_number")
    selected = payload.get("selected_choice_index")
    if not isinstance(attempt_id, str) or attempt_id != session.get("quiz_attempt_id"):
        return jsonify({"ok": False, "message": "Quiz attempt not found."}), 404
    if type(question_number) is not int or question_number < 1 or question_number > len(QUIZ_CORRECT_ANSWERS):
        return jsonify({"ok": False, "message": "Question number is invalid."}), 400
    if type(selected) is not int or selected < -1 or selected > 3:
        return jsonify({"ok": False, "message": "Selected answer is invalid."}), 400
    try:
        query = f"quiz_attempts?select=id,status,next_question,answers,total_score,correct_count,wrong_count&user_id=eq.{quote(session['user_id'])}&id=eq.{quote(attempt_id)}&limit=1"
        rows = supabase_data_request(query)
        if not rows:
            return jsonify({"ok": False, "message": "Quiz attempt not found."}), 404
        attempt = rows[0]
        if attempt.get("status") != "in_progress":
            return jsonify({"ok": False, "message": "This quiz attempt is no longer active."}), 409
        expected_number = int(attempt.get("next_question", 0)) + 1
        if question_number != expected_number:
            return jsonify({"ok": False, "message": "Questions must be answered in order."}), 409
        correct_choice = QUIZ_CORRECT_ANSWERS[question_number - 1]
        is_correct = selected == correct_choice
        points = QUIZ_POINTS[question_number - 1] if is_correct else 0
        details = list(attempt.get("answers") or [])
        details.append({"question_number": question_number, "selected_choice_index": None if selected == -1 else selected, "correct_choice_index": correct_choice, "is_correct": is_correct, "points_awarded": points})
        new_score = int(attempt.get("total_score") or 0) + points
        correct_count = int(attempt.get("correct_count") or 0) + int(is_correct)
        wrong_count = int(attempt.get("wrong_count") or 0) + int(not is_correct)
        endpoint = f"quiz_attempts?id=eq.{quote(attempt_id)}&user_id=eq.{quote(session['user_id'])}"
        update = {"answers": details, "next_question": question_number, "total_score": new_score, "max_score": sum(QUIZ_POINTS), "correct_count": correct_count, "wrong_count": wrong_count}
        supabase_data_request(endpoint, "PATCH", json.dumps(update).encode("utf-8"))
        return jsonify({"ok": True, "is_correct": is_correct, "correct_choice_index": correct_choice, "points_awarded": points, "total_score": new_score, "answers": details})
    except (RuntimeError, ValueError) as error:
        app.logger.exception("Could not grade a Christmas quiz answer")
        return jsonify({"ok": False, "message": f"Could not save this answer to Supabase: {error}"}), 503


@app.post("/api/quiz/warning")
def record_quiz_focus_warning():
    if "user_id" not in session:
        return jsonify({"ok": False, "message": "Please log in first."}), 401
    if not christmas_event_state()["quiz_open"]:
        return jsonify({"ok": False, "locked": True, "message": "The Christmas Quiz is not open right now."}), 403
    payload = request.get_json(silent=True) or {}
    attempt_id = payload.get("attempt_id", "")
    if not isinstance(attempt_id, str) or attempt_id != session.get("quiz_attempt_id"):
        return jsonify({"ok": False, "message": "Quiz attempt not found."}), 404
    try:
        query = f"quiz_attempts?select=id,warning_count,status&user_id=eq.{quote(session['user_id'])}&id=eq.{quote(attempt_id)}&limit=1"
        rows = supabase_data_request(query)
        if not rows:
            return jsonify({"ok": False, "message": "Quiz attempt not found."}), 404
        attempt = rows[0]
        count = int(attempt.get("warning_count", 0))
        if attempt.get("status") == "disqualified":
            return jsonify({"ok": True, "warning_count": count, "disqualified": True})
        if attempt.get("status") != "in_progress":
            return jsonify({"ok": False, "message": "This quiz attempt is already complete."}), 409
        count += 1
        disqualified = count > 5
        update = {"warning_count": count}
        if disqualified:
            update.update(status="disqualified", completed_at=datetime.now(timezone.utc).isoformat())
        endpoint = f"quiz_attempts?id=eq.{quote(attempt_id)}&user_id=eq.{quote(session['user_id'])}"
        supabase_data_request(endpoint, "PATCH", json.dumps(update).encode("utf-8"))
        return jsonify({"ok": True, "warning_count": count, "disqualified": disqualified})
    except (RuntimeError, ValueError) as error:
        app.logger.exception("Could not record a Christmas quiz focus warning")
        return jsonify({"ok": False, "message": f"Could not record the quiz warning: {error}"}), 503


@app.post("/api/quiz/finish")
def finish_quiz_attempt():
    if "user_id" not in session:
        return jsonify({"ok": False, "message": "Please log in first."}), 401
    if not christmas_event_state()["quiz_open"]:
        return jsonify({"ok": False, "locked": True, "message": "The Christmas Quiz is not open right now."}), 403
    payload = request.get_json(silent=True) or {}
    attempt_id = payload.get("attempt_id", "")
    language = payload.get("language", "en")
    if not isinstance(attempt_id, str) or attempt_id != session.get("quiz_attempt_id"):
        return jsonify({"ok": False, "message": "Quiz attempt not found."}), 404
    if language not in ("en", "ta"):
        return jsonify({"ok": False, "message": "Quiz language is invalid."}), 400
    try:
        query = f"quiz_attempts?select=id,status,warning_count,next_question,total_score,correct_count,wrong_count,answers&user_id=eq.{quote(session['user_id'])}&id=eq.{quote(attempt_id)}&limit=1"
        rows = supabase_data_request(query)
        if not rows:
            return jsonify({"ok": False, "message": "Quiz attempt not found."}), 404
        attempt = rows[0]
        if attempt.get("status") not in ("in_progress", "disqualified"):
            return jsonify({"ok": False, "message": "This quiz attempt is already complete."}), 409
        reported_warnings = payload.get("warning_count", 0)
        if type(reported_warnings) is not int or reported_warnings < 0 or reported_warnings > 1000:
            return jsonify({"ok": False, "message": "Quiz warning count is invalid."}), 400
        warning_count = max(int(attempt.get("warning_count", 0)), reported_warnings)
        answer_details = list(attempt.get("answers") or [])
        if attempt.get("status") != "disqualified" and int(attempt.get("next_question", 0)) != len(QUIZ_CORRECT_ANSWERS):
            return jsonify({"ok": False, "message": "Answer all quiz questions before submitting your final score."}), 409
        disqualified = attempt.get("status") == "disqualified" or warning_count > 5
        update = {
            "status": "disqualified" if disqualified else "completed",
            "language": language,
            "warning_count": warning_count,
            "total_score": int(attempt.get("total_score") or 0),
            "max_score": sum(QUIZ_POINTS),
            "correct_count": int(attempt.get("correct_count") or 0),
            "wrong_count": int(attempt.get("wrong_count") or 0),
            "answers": answer_details,
            "completed_at": datetime.now(timezone.utc).isoformat(),
        }
        endpoint = f"quiz_attempts?id=eq.{quote(attempt_id)}&user_id=eq.{quote(session['user_id'])}"
        supabase_data_request(endpoint, "PATCH", json.dumps(update).encode("utf-8"))
        activity_rpc("finish_activity", "quiz", None if disqualified else update["total_score"], attempt_id)
        if not disqualified:
            review = "\n".join(
                f"Question {item.get('question_number')}: {'correct' if item.get('is_correct') else 'incorrect'}"
                for item in answer_details
            )
            queue_submission_notification(
                "Christmas Quiz", session.get("name") or "Guest",
                f"{update['total_score']}/{update['max_score']}",
                f"Correct: {update['correct_count']}\nIncorrect: {update['wrong_count']}\n\nAnswer summary:\n{review}",
            )
            notify_completed_competition(session["user_id"], session.get("name") or "Guest")
        return jsonify({"ok": True, "saved": True, "score": update["total_score"], "correct_count": update["correct_count"], "wrong_count": update["wrong_count"], "disqualified": disqualified, "warning_count": warning_count, "answers": answer_details})
    except (RuntimeError, ValueError) as error:
        app.logger.exception("Could not save Christmas quiz results")
        return jsonify({"ok": False, "message": f"Your results are shown, but could not be saved to Supabase: {error}"}), 503


@app.get("/google/drive/connect")
def google_drive_connect():
    if "user_id" not in session:
        return redirect(url_for("home"))
    if not google_drive_oauth_configured():
        return redirect(url_for("christmas_crib", drive="setup"))
    state = secrets.token_urlsafe(32)
    session["google_drive_oauth_state"] = state
    redirect_uri = os.environ.get("GOOGLE_DRIVE_REDIRECT_URI") or url_for("google_drive_callback", _external=True)
    query = urlencode({
        "client_id": os.environ["GOOGLE_DRIVE_CLIENT_ID"],
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": f"openid email {DRIVE_FILE_SCOPE}",
        "access_type": "offline",
        "prompt": "consent",
        "include_granted_scopes": "true",
        "login_hint": os.environ.get("GOOGLE_DRIVE_OWNER_EMAIL", "sathryx@gmail.com"),
        "state": state,
    })
    return redirect(f"https://accounts.google.com/o/oauth2/v2/auth?{query}")


@app.get("/google/drive/callback")
def google_drive_callback():
    expected_state = session.pop("google_drive_oauth_state", None)
    if request.args.get("error"):
        return redirect(url_for("christmas_crib", drive="denied"))
    if not expected_state or not secrets.compare_digest(expected_state, request.args.get("state", "")):
        return redirect(url_for("christmas_crib", drive="state-error"))
    code = request.args.get("code", "")
    if not code or not google_drive_oauth_configured():
        return redirect(url_for("christmas_crib", drive="setup"))
    redirect_uri = os.environ.get("GOOGLE_DRIVE_REDIRECT_URI") or url_for("google_drive_callback", _external=True)
    try:
        tokens = google_json_request(
            "https://oauth2.googleapis.com/token", "POST",
            urlencode({
                "code": code,
                "client_id": os.environ["GOOGLE_DRIVE_CLIENT_ID"],
                "client_secret": os.environ["GOOGLE_DRIVE_CLIENT_SECRET"],
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            }).encode("utf-8"), content_type="application/x-www-form-urlencoded",
        )
        # OAuth may omit `scope` when it exactly matches the requested scopes.
        tokens.setdefault("scope", f"openid email {DRIVE_FILE_SCOPE}")
        if DRIVE_FILE_SCOPE not in tokens.get("scope", "").split():
            return redirect(url_for("christmas_crib", drive="scope"))
        identity = google_json_request("https://www.googleapis.com/oauth2/v2/userinfo", access_token=tokens.get("access_token"))
        owner = os.environ.get("GOOGLE_DRIVE_OWNER_EMAIL", "sathryx@gmail.com").strip().lower()
        if identity.get("email", "").strip().lower() != owner or not identity.get("verified_email", False):
            return redirect(url_for("christmas_crib", drive="wrong-account"))
        old_refresh = {}
        if DRIVE_TOKEN_PATH.is_file():
            try:
                old_refresh = json.loads(DRIVE_TOKEN_PATH.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                pass
        tokens["refresh_token"] = tokens.get("refresh_token") or old_refresh.get("refresh_token")
        tokens["expires_at"] = time.time() + int(tokens.get("expires_in", 3600))
        tokens["email"] = owner
        save_drive_tokens(tokens)
        return redirect(url_for("christmas_crib", drive="connected"))
    except (RuntimeError, KeyError):
        app.logger.exception("Google Drive OAuth callback failed")
        return redirect(url_for("christmas_crib", drive="error"))


@app.get("/api/drive/status")
def google_drive_status():
    if "user_id" not in session:
        return jsonify({"ok": False, "message": "Please log in first."}), 401
    owner = os.environ.get("GOOGLE_DRIVE_OWNER_EMAIL", "sathryx@gmail.com").strip().lower()
    if os.environ.get("GOOGLE_DRIVE_REFRESH_TOKEN", "").strip():
        email = owner
        scopes = DRIVE_FILE_SCOPE
        credential_source = "vercel_environment"
    else:
        email = ""
        scopes = ""
        credential_source = "local_token_file"
        if DRIVE_TOKEN_PATH.is_file():
            try:
                token_data = json.loads(DRIVE_TOKEN_PATH.read_text(encoding="utf-8"))
                email = token_data.get("email", "")
                scopes = token_data.get("scope", "")
            except (OSError, ValueError):
                pass
    return jsonify({
        "ok": True,
        "configured": google_drive_oauth_configured() and bool(os.environ.get("GOOGLE_DRIVE_REFRESH_TOKEN", "").strip() or email),
        "connected": bool(email and email.strip().lower() == owner and DRIVE_FILE_SCOPE in scopes.split()),
        "needs_reconnect": bool(email and email.strip().lower() == owner and DRIVE_FILE_SCOPE not in scopes.split()),
        "account": email,
        "owner": owner,
        "credential_source": credential_source,
    })


@app.get("/api/drive/health")
def google_drive_health():
    """Owner-only live check for OAuth refresh and Drive API access on Vercel."""
    if "user_id" not in session:
        return jsonify({"ok": False, "message": "Please log in first."}), 401
    owner = os.environ.get("GOOGLE_DRIVE_OWNER_EMAIL", "sathryx@gmail.com").strip().lower()
    if session.get("email", "").strip().lower() != owner:
        return jsonify({"ok": False, "message": "This diagnostic is available only to the configured Drive owner."}), 403
    try:
        drive_api_request("files", query="pageSize=1&fields=files(id,name)")
        return jsonify({"ok": True, "message": "Google OAuth refresh and Google Drive API access are working.", "credential_source": "vercel_environment" if os.environ.get("GOOGLE_DRIVE_REFRESH_TOKEN", "").strip() else "local_token_file"})
    except RuntimeError as error:
        app.logger.warning("Owner-triggered Google Drive health check failed: %s", error)
        return jsonify({"ok": False, "message": str(error)}), 503


@app.post("/api/crib/save")
def save_crib_submission():
    if "user_id" not in session:
        return jsonify({"ok": False, "message": "Please log in to save a Christmas Crib."}), 401
    if not christmas_event_state()["crib_open"]:
        return jsonify({"ok": False, "locked": True, "message": "The Christmas Crib challenge opens on December 8 and closes on December 23, 2026."}), 403
    if not os.environ.get("SUPABASE_URL") or not os.environ.get("SUPABASE_SECRET_KEY"):
        return jsonify({"ok": False, "message": "Add SUPABASE_SECRET_KEY to .env and run supabase/crib_submissions.sql before saving designs."}), 503
    payload = request.get_json(silent=True) or {}
    data_url = payload.get("image_data", "")
    prefix = "data:image/jpeg;base64,"
    if not isinstance(data_url, str) or not data_url.startswith(prefix):
        return jsonify({"ok": False, "message": "The scene image could not be prepared. Please try again."}), 400
    try:
        image_bytes = base64.b64decode(data_url[len(prefix):], validate=True)
    except (binascii.Error, ValueError):
        return jsonify({"ok": False, "message": "The scene image data is invalid. Please try again."}), 400
    if not image_bytes.startswith(b"\xff\xd8") or len(image_bytes) > 4 * 1024 * 1024:
        return jsonify({"ok": False, "message": "The exported image is too large or is not a JPEG."}), 413
    try:
        existing = reconcile_deleted_crib(session["user_id"])
        if existing:
            if existing.get("in_progress"):
                return jsonify({"ok": False, "in_progress": True, "message": "A Crib save is already in progress for this account. Wait a few minutes, then refresh the page to check its status."}), 409
            return jsonify({"ok": False, "submitted": True, "submission": existing, "message": "Your Christmas Crib has already been submitted. Open the result to review your score and feedback."}), 409
        claim = activity_rpc("claim_activity", "crib")
        if not isinstance(claim, dict): claim = claim[0] if claim else {}
        if not claim.get("allowed"):
            is_submitted = claim.get("reason") == "submitted"
            return jsonify({"ok": False, "submitted": is_submitted, "in_progress": not is_submitted, "message": "Your Christmas Crib has already been submitted. Open the result to review your score and feedback." if is_submitted else "Your Crib is already being saved. Please wait a moment."}), 409
    except RuntimeError as error:
        app.logger.warning("Crib submission status/claim failed: %s", error)
        return jsonify({"ok": False, "message": f"Submission storage is not ready. Run supabase/leaderboard.sql. Details: {error}"}), 503
    try:
        scores = evaluate_crib_image(image_bytes)
    except RuntimeError as error:
        app.logger.warning("Crib Gemini scoring failed: %s", error)
        try: activity_rpc("release_activity", "crib")
        except RuntimeError: app.logger.exception("Could not release Crib submission claim after scoring failure")
        return jsonify({"ok": False, "message": f"The score could not be prepared, so your Crib was not submitted. {error}"}), 503

    try:
        drive_file = upload_crib_image(image_bytes, session.get("name") or "Christmas-Crib")
    except RuntimeError as error:
        app.logger.warning("Crib Google Drive upload failed: %s", error)
        try: activity_rpc("release_activity", "crib")
        except RuntimeError: app.logger.exception("Could not release Crib submission claim")
        return jsonify({"ok": False, "message": str(error)}), 503

    project_url = os.environ.get("SUPABASE_URL", "")
    project_ref = (urlsplit(project_url).hostname or "").split(".")[0]
    message = f"Your Christmas Crib is saved in Supabase project {project_ref} and scored."
    if not drive_file["link_sharing_enabled"]:
        message += " Google Drive's sharing policy did not allow a public link; update access in Drive before sharing."

    submission_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    submission = {
        "id": submission_id,
        "user_id": session["user_id"],
        "display_name": session.get("name") or "Guest",
        "drive_file_id": drive_file["id"],
        "drive_url": drive_file["url"],
        "total_score": scores["total"],
        "scores": scores,
        "feedback": scores.get("feedback", ""),
    }
    try:
        supabase_data_request("crib_submissions", "POST", json.dumps(submission).encode("utf-8"))
        saved_rows = supabase_data_request(
            f"crib_submissions?select=id&id=eq.{quote(submission_id)}&limit=1"
        )
        if not saved_rows:
            raise RuntimeError("Supabase accepted the save request but the Crib row could not be found afterward. Check that this deployment's SUPABASE_URL points to the project where you are viewing the database.")
        activity_rpc("finish_activity", "crib", submission["total_score"], submission_id)
    except RuntimeError as error:
        app.logger.exception("Supabase could not record a saved Crib image")
        try: activity_rpc("release_activity", "crib")
        except RuntimeError: app.logger.exception("Could not release Crib submission claim")
        return jsonify({"ok": False, "message": f"The image is in Google Drive, but its score could not be added to Supabase: {error}", "drive_url": drive_file["url"]}), 503
    queue_submission_notification(
        "Christmas Crib", submission["display_name"], f"{submission['total_score']}/100",
        f"Google Drive design: {drive_file['url']}\nOriginality: {scores['originality']}/20\nNativity knowledge: {scores['nativity_knowledge']}/20\nDevotional theme: {scores['devotional_theme']}/20\nComposition: {scores['visual_composition']}/20\nCraft and detail: {scores['craft_and_detail']}/20",
    )
    notify_completed_competition(session["user_id"], submission["display_name"])
    return jsonify({
        "ok": True,
        "message": message,
        "submission": {
            "database_project": project_ref,
            "id": submission_id,
            "name": submission["display_name"],
            "drive_url": drive_file["url"],
            "drive_file_id": drive_file["id"],
            "link_sharing_enabled": drive_file["link_sharing_enabled"],
            "total_score": scores["total"],
            "scores": scores,
            "feedback": submission["feedback"],
            "strengths": (scores or {}).get("strengths", []),
            "improvements": (scores or {}).get("improvements", []),
            "created_at": created_at,
        },
    })


@app.get("/api/me")
def me():
    if "user_id" not in session:
        return jsonify({"logged_in": False})
    return jsonify({"logged_in": True, "name": session.get("name"), "email": session.get("email")})


@app.post("/api/register")
def register():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    if len(name) < 2 or len(name) > 80:
        return jsonify({"ok": False, "message": "Please enter a name with at least 2 characters."}), 400
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        return jsonify({"ok": False, "message": "Please enter a valid email address."}), 400
    if len(password) < 8:
        return jsonify({"ok": False, "message": "Use a password with at least 8 characters."}), 400
    try:
        response = supabase_auth_request("signup", {
            "email": email,
            "password": password,
            "data": {"name": name},
        })
        user = response.get("user") or (response if response.get("id") else None)
        if not response.get("access_token") or not user:
            return jsonify({
                "ok": True,
                "logged_in": False,
                "requires_confirmation": True,
                "message": "Account created. Check your email to confirm it, then log in.",
            })
        return jsonify(save_app_session(user))
    except RuntimeError as error:
        return jsonify({"ok": False, "message": str(error)}), 503
    except SupabaseAuthError as error:
        message = auth_error_message(error, "register")
        status = 409 if "already exists" in message else error.status
        return jsonify({"ok": False, "message": message}), status
    except Exception as error:
        app.logger.exception("Supabase registration request failed")
        return jsonify({"ok": False, "message": "Registration is temporarily unavailable. Please try again."}), 503


@app.post("/api/login")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    if not email or not password:
        return jsonify({"ok": False, "message": "Enter your email and password."}), 400
    try:
        response = supabase_auth_request("token?grant_type=password", {"email": email, "password": password})
        return jsonify(save_app_session(response["user"]))
    except RuntimeError as error:
        return jsonify({"ok": False, "message": str(error)}), 503
    except SupabaseAuthError as error:
        message = auth_error_message(error)
        app.logger.warning("Supabase login rejected (HTTP %s, code %s): %s", error.status, error.code or "unknown", str(error))
        return jsonify({"ok": False, "message": message}), error.status
    except Exception as error:
        app.logger.exception("Supabase login request failed")
        return jsonify({"ok": False, "message": "Login is temporarily unavailable. Please try again."}), 503


@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify({"ok": True})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=os.environ.get("FLASK_DEBUG", "false").lower() == "true")
