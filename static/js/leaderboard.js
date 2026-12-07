(() => {
  const status = document.getElementById('leaderboardStatus');
  const rowsRoot = document.getElementById('leaderboardRows');
  const podiumRoot = document.getElementById('leaderboardPodium');
  const mineRoot = document.getElementById('myLeaderboardCard');
  const userId = document.body.dataset.userId;
  const rankIcon = index => ['👑', '🥈', '🥉'][index] || `#${index + 1}`;
  async function load() {
    try {
      const response = await fetch('/api/leaderboard'); const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.message || 'Leaderboard is not available yet.');
      rowsRoot.replaceChildren(); podiumRoot.replaceChildren();
      if (data.mine) {
        const mine = data.mine;
        mineRoot.hidden = false;
        const progress = mine.total_score == null ? 'Finish both the Crib and Quiz to earn your combined place.' : `Your combined score is ${mine.total_score}/100.`;
        mineRoot.innerHTML = `<span class="my-leaderboard-icon">✨</span><div><b>${escapeHtml(mine.display_name || 'Your account')}</b><p>${progress}</p><small>Crib: ${mine.crib_score == null ? 'Not submitted' : `${mine.crib_score}/100`}　·　Quiz: ${mine.quiz_score == null ? 'Not completed' : `${mine.quiz_score}/30`}</small></div>${mine.total_score == null ? '' : `<strong>${mine.total_score}<small>/100</small></strong>`}`;
      }
      if (!data.entries.length) {
        status.textContent = 'The first combined places will appear here once someone completes both adventures.';
        return;
      }
      status.textContent = `${data.entries.length} Christmas ${data.entries.length === 1 ? 'maker' : 'makers'} have completed both adventures.`;
      data.entries.slice(0, 3).forEach((entry, index) => {
        const card = document.createElement('article'); card.className = `podium-card podium-${index + 1}${entry.user_id === userId ? ' is-current' : ''}`;
        card.innerHTML = `<span class="podium-medal">${rankIcon(index)}</span><span class="podium-name">${escapeHtml(entry.display_name)}</span><strong>${entry.total_score}<small>/100</small></strong><span class="podium-breakdown">Crib ${entry.crib_score} · Quiz ${entry.quiz_score}/30</span>`;
        podiumRoot.append(card);
      });
      data.entries.forEach(entry => {
        const row = document.createElement('tr'); if (entry.user_id === userId) row.className = 'is-current';
        row.innerHTML = `<td><span class="leaderboard-rank">${rankIcon(entry.rank - 1)}</span></td><td><b>${escapeHtml(entry.display_name)}</b>${entry.user_id === userId ? '<span class="you-badge">YOU</span>' : ''}</td><td>${entry.crib_score}<small>/100</small></td><td>${entry.quiz_score}<small>/30</small></td><td class="leaderboard-total">${entry.total_score}<small>/100</small></td>`;
        rowsRoot.append(row);
      });
    } catch (error) { status.textContent = error.message || 'Could not load the leaderboard.'; }
  }
  function escapeHtml(value) { const node = document.createElement('span'); node.textContent = value; return node.innerHTML; }
  load();
})();
