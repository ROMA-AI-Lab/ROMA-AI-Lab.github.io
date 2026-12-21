(() => {
    const timeline = document.querySelector('.seminar-timeline');
    const poster = document.querySelector('#next-seminar');
    const archiveCount = document.querySelector('.archive-count');
    const sessionTotal = document.querySelector('#session-total');
    const seminarRange = document.querySelector('#seminar-range');

    if (!timeline || !poster) return;

    const escapeHTML = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
    })[char]);

    const pad = (value) => String(value).padStart(2, '0');

    const formatDateParts = (dateString) => {
        const date = new Date(`${dateString}T00:00:00+08:00`);
        return {
            month: new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'Asia/Shanghai' }).format(date),
            day: new Intl.DateTimeFormat('en-US', { day: '2-digit', timeZone: 'Asia/Shanghai' }).format(date),
            year: new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: 'Asia/Shanghai' }).format(date)
        };
    };

    const renderSpeakers = (speakers) => {
        if (!speakers?.length) return '';
        return `
            <div class="seminar-speakers" aria-label="Speakers">
                <span class="speakers-label">Speakers</span>
                <ul>${speakers.map((speaker) => `<li>${escapeHTML(speaker)}</li>`).join('')}</ul>
            </div>`;
    };

    const renderTopics = (topics) => {
        if (!topics?.length) return '';
        return `
            <ul class="topic-list" aria-label="Topics">
                ${topics.map((topic) => `<li>${escapeHTML(topic)}</li>`).join('')}
            </ul>`;
    };

    const renderPastSession = (session) => {
        const date = formatDateParts(session.date);
        return `
            <li class="seminar-item">
                <div class="seminar-date" datetime="${escapeHTML(session.date)}">
                    <span class="date-month">${date.month}</span>
                    <strong>${date.day}</strong>
                    <span class="date-year">${date.year}</span>
                </div>
                <article class="seminar-card">
                    <div class="seminar-card-top">
                        <span class="session-no">Session ${pad(session.sessionNo)}</span>
                        <span class="session-time">${escapeHTML(session.time)}</span>
                    </div>
                    <h3>${escapeHTML(session.title)}</h3>
                    ${renderSpeakers(session.speakers)}
                    <p>${escapeHTML(session.summary)}</p>
                    ${renderTopics(session.topics)}
                </article>
            </li>`;
    };

    const renderUpcoming = (session) => {
        const hasDate = Boolean(session.date && session.startsAt);
        const date = hasDate ? formatDateParts(session.date) : null;
        poster.hidden = false;
        poster.innerHTML = `
            <div class="poster-main">
                <div class="poster-kicker">
                    <span class="poster-status"><span class="status-dot"></span>Next seminar</span>
                    <span class="poster-session">Session ${pad(session.sessionNo)}</span>
                </div>
                <h2 id="next-seminar-title">${escapeHTML(session.title)}</h2>
                ${session.meetingUrl
                    ? `<a class="poster-join poster-join-mobile" href="${escapeHTML(session.meetingUrl)}" target="_blank" rel="noopener">
                           <span>Join Tencent Meeting</span>
                           <small>${escapeHTML(session.meetingCode || '')}</small>
                       </a>`
                    : ''}
                <p class="poster-summary">${escapeHTML(session.summary)}</p>
                ${renderSpeakers(session.speakers)}
            </div>
            <div class="poster-side" aria-label="Session schedule">
                <div class="poster-date">
                    ${hasDate
                        ? `<span>${date.month}</span><strong>${date.day}</strong><small>${date.year}</small>`
                        : `<span>Date</span><strong>TBA</strong><small>To be announced</small>`}
                </div>
                <div class="poster-time">
                    <span>Time</span>
                    <strong>${escapeHTML(session.time || 'To be announced')}</strong>
                </div>
                ${session.meetingUrl
                    ? `<a class="poster-join" href="${escapeHTML(session.meetingUrl)}" target="_blank" rel="noopener">
                           <span>Join Tencent Meeting</span>
                           <small>${escapeHTML(session.meetingCode || '')}</small>
                       </a>`
                    : `<p>${hasDate ? 'ROMA Lab undergraduate seminar series.' : 'The schedule will be posted once confirmed.'}</p>`}
            </div>`;
    };

    fetch('../data/undergraduate-seminar.json', { cache: 'no-store' })
        .then((response) => {
            if (!response.ok) throw new Error('Unable to load seminar data');
            return response.json();
        })
        .then((data) => {
            const now = new Date();
            const sessions = Array.isArray(data.sessions) ? data.sessions : [];
            const past = sessions
                .filter((session) => session.endsAt && new Date(session.endsAt) <= now)
                .sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt));
            const upcoming = sessions
                .filter((session) => !session.endsAt || new Date(session.endsAt) > now)
                .sort((a, b) => a.sessionNo - b.sessionNo);

            timeline.innerHTML = past.map(renderPastSession).join('');
            timeline.hidden = past.length === 0;
            archiveCount.textContent = `${pad(past.length)} · Latest first`;
            sessionTotal.textContent = `${past.length} sessions`;
            if (past.length) {
                const first = formatDateParts(past[past.length - 1].date);
                const last = formatDateParts(past[0].date);
                seminarRange.textContent = first.month === last.month && first.year === last.year
                    ? `${first.month} ${last.year}`
                    : `${first.month}–${last.month} ${last.year}`;
            } else {
                seminarRange.textContent = 'Schedule coming soon';
            }

            if (upcoming.length) {
                renderUpcoming(upcoming[0]);
            } else {
                poster.hidden = true;
                poster.innerHTML = '';
            }
        })
        .catch((error) => {
            console.error(error);
            poster.hidden = true;
            timeline.innerHTML = '<li class="res-empty">Seminar notices are temporarily unavailable. Please check back soon.</li>';
        });
})();
