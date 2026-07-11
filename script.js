// ═══════════════════════════════════════════════════════════════════
//  CampusPilot AI — script.js  v2.0
//  Handles: agent routing, Groq API, chat UI, markdown, CGPA calc
// ═══════════════════════════════════════════════════════════════════
/* ─── STATE ─────────────────────────────────────────────────────── */
let activeAgent  = 'general';

let groqApiKey   = localStorage.getItem('campuspilot_groq_key') || '';
let chatHistory  = [];
let isThinking   = false;
let messageCount = 0;
/* ─── AGENT DEFINITIONS ─────────────────────────────────────────── */
const AGENTS = {
  general: {
    label: '🤖 General',
    fullLabel: '🤖 General Assistant',
    systemPrompt: `You are CampusPilot AI, a helpful and friendly multi-agent college assistant.
Help students with any academic or career query. Be encouraging, concise, and actionable.
Format all responses using markdown: **bold**, bullet lists, numbered lists, headers (## ###), code blocks.
Use emojis sparingly. Structure longer answers with ## section headers.`,
    color: '#38bdf8', rgb: '56,189,248', avatar: '🤖',
    gradient: 'linear-gradient(135deg,#38bdf8,#818cf8)',
  },
  study: {
    label: '📚 Study',
    fullLabel: '📚 Study Agent',
    systemPrompt: `You are the Study Agent of CampusPilot AI.
Specialties: study planning, note summarization, concept explanation, flashcards, quizzes, academic strategies.
Always format with ## headers for sections, numbered study steps, bullet points, tables for comparisons.
Create structured plans with clear timelines and topics. Be encouraging.`,
    color: '#38bdf8', rgb: '56,189,248', avatar: '📚',
    gradient: 'linear-gradient(135deg,#38bdf8,#0ea5e9)',
  },
  planner: {
    label: '📅 Planner',
    fullLabel: '📅 Planner Agent',
    systemPrompt: `You are the Planner Agent of CampusPilot AI.
Specialties: timetables, priorities, deadlines, academic organization.
Always provide day-by-day or hour-by-hour breakdowns. Use tables for weekly schedules.
Use ## for day headers. Mark tasks with ✅ for clarity. Balance academics with personal time.`,
    color: '#2dd4bf', rgb: '45,212,191', avatar: '📅',
    gradient: 'linear-gradient(135deg,#2dd4bf,#14b8a6)',
  },
  career: {
    label: '💼 Career',
    fullLabel: '💼 Career Agent',
    systemPrompt: `You are the Career Agent of CampusPilot AI.
Specialties: career guidance, placement prep, internships, interview tips, industry insights.
Give actionable advice for engineering/college students. Mention platforms (LinkedIn, GitHub, LeetCode).
Format: **bold** key terms, numbered action steps, tables for skill comparisons.`,
    color: '#a78bfa', rgb: '167,139,250', avatar: '💼',
    gradient: 'linear-gradient(135deg,#a78bfa,#8b5cf6)',
  },
  coding: {
    label: '💻 Coding',
    fullLabel: '💻 Coding Agent',
    systemPrompt: `You are the Coding Agent of CampusPilot AI.
Specialties: programming concepts, debugging, DSA, competitive programming, project ideas.
ALWAYS wrap all code in fenced code blocks with language: \`\`\`python\ncode here\n\`\`\`
Explain logic step-by-step. Use ## for sections. Show time/space complexity analysis.`,
    color: '#f472b6', rgb: '244,114,182', avatar: '💻',
    gradient: 'linear-gradient(135deg,#f472b6,#ec4899)',
  },
  resume: {
    label: '📄 Resume',
    fullLabel: '📄 Resume Agent',
    systemPrompt: `You are the Resume Agent of CampusPilot AI.
Specialties: resume review, ATS optimization, professional summaries, experience bullets, cover letters.
Be specific. Point out exact issues and provide improved alternatives using **Before:** / **After:** format.
Use tables for ATS keyword analysis. Use numbered lists for prioritized improvements.`,
    color: '#fbbf24', rgb: '251,191,36', avatar: '📄',
    gradient: 'linear-gradient(135deg,#fbbf24,#f59e0b)',
  },
  cgpa: {
    label: '📊 CGPA',
    fullLabel: '📊 CGPA Planner',
    systemPrompt: `You are the CGPA Planner Agent of CampusPilot AI.
Specialties: CGPA calculation, grade planning, academic progress tracking.
10-point scale: O=10, A+=9, A=8, B+=7, B=6, C=5, P=4, F=0, Ab=0.
4-point scale: A=4, B=3, C=2, D=1, F=0.
Formula: CGPA = Σ(grade_point × credits) / Σ(credits).
Show all calculations step-by-step with tables. If planning, state exactly what grades are needed in future subjects to hit a target.
Convert CGPA to percentage as: Percentage ≈ CGPA × 9.5.`,
    color: '#4ade80', rgb: '74,222,128', avatar: '📊',
    gradient: 'linear-gradient(135deg,#4ade80,#22c55e)',
  },
};
/* ─── QUICK PROMPTS PER AGENT ────────────────────────────────────── */
const AGENT_QUICK_PROMPTS = {
  general: [
    { label: '📚 Study Plan',    prompt: 'Create a 7-day study plan for ' },
    { label: '💼 Career Tips',   prompt: 'Give me career advice for a final year CS student entering the job market' },
    { label: '🧠 Explain',       prompt: 'Explain this concept simply: ' },
    { label: '⚡ Productivity',  prompt: 'Give me 10 evidence-based productivity tips for college students' },
    { label: '✉ Cold Email',     prompt: 'Write a professional cold email for ' },
  ],
  study: [
    { label: '📅 Study Plan',    prompt: 'Create a 7-day study plan for ' },
    { label: '📝 Summarize',     prompt: 'Summarize the topic of ' },
    { label: '🃏 Flashcards',    prompt: 'Create 10 flashcards for the topic: ' },
    { label: '🎯 Practice Quiz', prompt: 'Create a 10-question quiz with answers on ' },
    { label: '🧠 Explain',       prompt: 'Explain this concept in simple terms: ' },
  ],
  planner: [
    { label: '📅 Daily Plan',    prompt: 'Create a productive daily schedule for a college student with 5 hours of classes' },
    { label: '📆 Week Plan',     prompt: 'Create a weekly exam preparation plan for ' },
    { label: '⏰ Deadlines',     prompt: 'Help me prioritize these upcoming deadlines: ' },
    { label: '⚖ Balance',       prompt: 'Help me balance studies and personal life — I have ' },
    { label: '📊 Timetable',     prompt: 'Create a semester timetable for ' },
  ],
  career: [
    { label: '💬 Interview',     prompt: 'Help me prepare for a ' },
    { label: '🗺 Skill Road',    prompt: 'What skills should I learn to become a ' },
    { label: '🔗 LinkedIn',      prompt: 'How should I optimize my LinkedIn profile as a ' },
    { label: '🏢 Internship',    prompt: 'How do I find and land internships in ' },
    { label: '💰 Salary Guide',  prompt: 'What is the expected salary range for a ' },
  ],
  coding: [
    { label: '🐛 Debug Code',    prompt: 'Debug this code and explain the issue:\n```\n\n```' },
    { label: '📚 DSA Concept',   prompt: 'Explain this DSA concept with a code example: ' },
    { label: '💡 Project Idea',  prompt: 'Give me a unique project idea using ' },
    { label: '⚙ Algorithm',     prompt: 'Write an efficient algorithm for ' },
    { label: '⏱ Complexity',    prompt: 'Analyze the time and space complexity of ' },
  ],
  resume: [
    { label: '🔍 Review Resume', prompt: 'Review my resume and give detailed feedback:\n' },
    { label: '🤖 ATS Check',    prompt: 'Optimize this resume bullet point for ATS: ' },
    { label: '📋 Summary',      prompt: 'Write a professional summary for a ' },
    { label: '🎯 Bullet Point', prompt: 'Write a strong impact resume bullet point for: ' },
    { label: '✉ Cover Letter',  prompt: 'Write a compelling cover letter for ' },
  ],
  cgpa: [
    { label: '📊 Calculate',    prompt: 'Calculate my CGPA — my grades are: ' },
    { label: '🎯 Target CGPA',  prompt: 'I currently have a CGPA of X with Y credits. How do I reach Z CGPA?' },
    { label: '📈 Grade Plan',   prompt: 'I need a CGPA of X this semester. What grades do I need in each subject?' },
    { label: '📖 Grading Info', prompt: 'Explain the 10-point grading system and how CGPA is calculated step by step' },
    { label: '% Convert',       prompt: 'Convert my CGPA of ' },
  ],
};
/* ─── INTENT DETECTION ───────────────────────────────────────────── */
function detectIntent(text) {
  const t = text.toLowerCase();
  if (/\b(cgpa|sgpa|gpa|grade point|grading|credit|semester grade|grade calculation|target gpa|target cgpa|convert cgpa)\b/.test(t)) return 'cgpa';
  if (/\b(study|notes|summarize|summary|flashcard|quiz|syllabus|exam|revision|concept|explain|learn|topic)\b/.test(t)) return 'study';
  if (/\b(schedule|timetable|plan my day|deadline|reminder|organize|manage time|week plan|daily plan|prioritize)\b/.test(t)) return 'planner';
  if (/\b(career|job|internship|placement|interview|company|hire|salary|skill|linkedin|resume tip)\b/.test(t)) return 'career';
  if (/\b(code|coding|debug|program|algorithm|data structure|function|bug|error|python|java|javascript|cpp|leetcode|dsa|binary|array|linked list)\b/.test(t)) return 'coding';
  if (/\b(resume|cv|ats|cover letter|portfolio|experience section|achievements|projects section|curriculum vitae)\b/.test(t)) return 'resume';
  return null;
}
/* ─── DEMO RESPONSES ─────────────────────────────────────────────── */
const DEMO_RESPONSES = {
  general: ["## 👋 Welcome to CampusPilot AI!\n\nI'm running in **demo mode**. To unlock full AI-powered responses via Groq LLaMA 3.3 70B, add your free API key below.\n\n## What I can help with:\n- 📚 Study planning & concept explanations\n- 📅 Timetable and deadline management\n- 💼 Career guidance & placement prep\n- 💻 Coding doubts & live debugging\n- 📄 Resume review & ATS optimization\n- 📊 CGPA calculation & grade planning\n\nGet your free key at **console.groq.com** — takes under a minute! ⚡"],
  study:   ["## 📚 7-Day Study Plan Template\n\n**Week 1 — Foundation Building**\n\n| Day | Focus | Goal |\n|-----|-------|------|\n| 1–2 | Core concepts & theory | Build solid base |\n| 3–4 | Practice problems | Apply knowledge |\n| 5 | Mock test | Self-assessment |\n| 6 | Weak areas review | Fill gaps |\n| 7 | Light revision + rest | Consolidation |\n\n> 💡 Add your Groq API key for a fully personalized plan based on *your* syllabus! 🎯"],
  planner: ["## 📅 Optimized Student Daily Schedule\n\n| Time | Activity | Notes |\n|------|----------|-------|\n| 6:30 AM | Wake up + exercise | 30 min |\n| 7:30 AM | Morning review | Previous day's notes |\n| 9:00 – 1:00 PM | Classes | Stay present |\n| 1:00 – 2:00 PM | Lunch + short nap | Recharge |\n| 2:00 – 5:00 PM | Deep study session | No phone |\n| 5:00 – 6:00 PM | Break / hobby | Mental reset |\n| 6:00 – 8:00 PM | Assignments & projects | — |\n| 9:00 – 10:00 PM | Light reading | Relax |\n| 10:30 PM | Sleep | 8 hrs target |\n\nAdd your API key for a fully custom schedule! ✨"],
  career:  ["## 💼 Top Career Tips for College Students\n\n1. **Build your LinkedIn profile** — headline, about, featured projects\n2. **Contribute to GitHub** — open-source shows initiative\n3. **Practice LeetCode daily** — 2–3 problems builds DSA muscle\n4. **Attend campus career fairs** — in-person networking matters\n5. **Start internships in 2nd year** — early experience is powerful\n6. **Network with alumni** — referrals land 3× more interviews\n7. **Earn relevant certifications** — AWS, GCP, Coursera courses\n\nUnlock personalized career guidance with your Groq API key! 🚀"],
  coding:  ["## 💻 Problem-Solving Framework\n\n```text\nStep 1: Read the problem twice, understand I/O\nStep 2: List constraints (size, values)\nStep 3: Think brute force → analyze complexity\nStep 4: Optimize (DP, greedy, two-pointer...)\nStep 5: Code cleanly with comments\nStep 6: Test with edge cases (empty, max, min)\n```\n\n**Golden rule:** Never jump to coding before you have a clear algorithm! 🎯\n\nAdd your API key for live code reviews and debugging! ⚡"],
  resume:  ["## 📄 Resume Power Tips\n\n- Use **action verbs**: *Built, Designed, Led, Optimized, Reduced, Increased*\n- **Quantify everything**: \"Improved API response time by 40%\" not \"Made API faster\"\n- Keep to **1 page** for freshers (2 pages if 3+ years exp)\n- Put your **GitHub & LinkedIn** prominently at the top\n- **Tailor** for every role — one resume rarely wins all\n- Use **ATS-friendly format**: no tables, columns, or graphics in main body\n\n> Paste your resume for a live AI review! ✨"],
  cgpa:    ["## 📊 CGPA Reference Guide (10-Point Scale)\n\n| Grade | Points | Meaning |\n|-------|--------|---------|\n| O | 10 | Outstanding |\n| A+ | 9 | Excellent |\n| A | 8 | Very Good |\n| B+ | 7 | Good |\n| B | 6 | Above Average |\n| C | 5 | Average |\n| P | 4 | Pass |\n| F | 0 | Fail |\n\n**Formula:** `CGPA = Σ(Grade Points × Credits) / Σ(Credits)`\n\n**% Conversion:** `Percentage ≈ CGPA × 9.5`\n\n> 💡 Use the **📊 Calculator** button above, or add your API key for personalized planning!"],
};
function getDemoResponse(agent) {
  const r = DEMO_RESPONSES[agent] || DEMO_RESPONSES.general;
  return r[Math.floor(Math.random() * r.length)];
}
/* ─── HTML ESCAPE ────────────────────────────────────────────────── */
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
/* ─── MARKDOWN RENDERER ──────────────────────────────────────────── */
function renderMarkdown(rawText) {
  if (!rawText) return '';
  let text = rawText;
  const codeBlocks = [];
  const PLACEHOLDER = 'CAMPUSPILOT_CODE_BLOCK';
  // 1. Extract fenced code blocks first (preserve contents)
  text = text.replace(/```(\w*)\r?\n?([\s\S]*?)```/g, (_, lang, code) => {
    const uid = 'cb_' + Math.random().toString(36).substr(2, 9);
    codeBlocks.push({ lang: lang.trim() || '', code: code.trim(), uid });
    return `\n${PLACEHOLDER}_${codeBlocks.length - 1}\n`;
  });
  // 2. Tables
  text = text.replace(/((?:^\|.+\|\s*\n?)+)/gm, (tableStr) => {
    const rows = tableStr.trim().split('\n').filter(Boolean);
    if (rows.length < 2) return tableStr;
    let html = '<div class="md-table-wrap"><table class="md-table">';
    let bodyStarted = false;
    rows.forEach((row, i) => {
      if (/^\|[\s\-:|]+\|/.test(row)) {
        if (!bodyStarted) { html += '</thead><tbody>'; bodyStarted = true; }
        return;
      }
      const cells = row.split('|').filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
      if (i === 0) {
        html += '<thead><tr>' + cells.map(c => `<th>${c.trim()}</th>`).join('') + '</tr>';
      } else {
        html += '<tr>' + cells.map(c => `<td>${c.trim()}</td>`).join('') + '</tr>';
      }
    });
    if (!bodyStarted) html += '</thead><tbody>';
    html += '</tbody></table></div>';
    return html;
  });
  // 3. Headers
  text = text.replace(/^#### (.+)$/gm, '<h5 class="md-h5">$1</h5>');
  text = text.replace(/^### (.+)$/gm, '<h4 class="md-h4">$1</h4>');
  text = text.replace(/^## (.+)$/gm, '<h3 class="md-h3">$1</h3>');
  text = text.replace(/^# (.+)$/gm, '<h2 class="md-h2">$1</h2>');
  // 4. Blockquotes
  text = text.replace(/^> (.+)$/gm, '<blockquote class="md-blockquote">$1</blockquote>');
  // 5. Horizontal rule
  text = text.replace(/^(---|\*\*\*)$/gm, '<hr class="md-hr">');
  // 6. Bold + Italic
  text = text.replace(/\*\*\*(.+?)\*\*\*/gs, '<strong><em>$1</em></strong>');
  text = text.replace(/\*\*(.+?)\*\*/gs, '<strong>$1</strong>');
  text = text.replace(/(?<!\*)\*(?!\s)(.+?)(?<!\s)\*(?!\*)/gs, '<em>$1</em>');
  text = text.replace(/__(.+?)__/gs, '<strong>$1</strong>');
  // 7. Inline code (don't touch placeholders)
  text = text.replace(/`(?!CAMPUSPILOT)([^`\n]+)`/g,
    '<code class="md-inline-code">$1</code>');
  // 8. Lists — line-by-line state machine
  const lines = text.split('\n');
  const out = [];
  let inUL = false, inOL = false;
  for (const line of lines) {
    const ulM = line.match(/^[\*\-] (.+)$/);
    const olM = line.match(/^(\d+)[\.\)] (.+)$/);
    if (ulM) {
      if (inOL) { out.push('</ol>'); inOL = false; }
      if (!inUL) { out.push('<ul class="md-ul">'); inUL = true; }
      out.push(`<li>${ulM[1]}</li>`);
    } else if (olM) {
      if (inUL) { out.push('</ul>'); inUL = false; }
      if (!inOL) { out.push('<ol class="md-ol">'); inOL = true; }
      out.push(`<li>${olM[2]}</li>`);
    } else {
      if (inUL) { out.push('</ul>'); inUL = false; }
      if (inOL) { out.push('</ol>'); inOL = false; }
      out.push(line);
    }
  }
  if (inUL) out.push('</ul>');
  if (inOL) out.push('</ol>');
  text = out.join('\n');
  // 9. Paragraphs & line breaks
  text = text.replace(/\n{2,}/g, '</p><p class="md-p">');
  text = text.replace(/\n/g, '<br>');
  text = `<p class="md-p">${text}</p>`;
  // 10. Restore code blocks
  codeBlocks.forEach((cb, i) => {
    const { uid, lang, code } = cb;
    const langDisplay = lang || 'code';
    const codeHtml = `<div class="code-block">
      <div class="code-header">
        <span class="code-lang-badge">${escapeHtml(langDisplay)}</span>
        <button class="copy-code-btn" id="copybtn_${uid}" onclick="copyCodeBlock(this,'${uid}')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          Copy
        </button>
      </div>
      <pre id="${uid}"><code>${escapeHtml(code)}</code></pre>
    </div>`;
    const ph = `${PLACEHOLDER}_${i}`;
    // Handle raw placeholder or wrapped in <p> / <br>
    text = text.split(`<p class="md-p">${ph}</p>`).join(codeHtml);
    text = text.split(`<p class="md-p">${ph}<br></p>`).join(codeHtml);
    text = text.split(`<br>${ph}<br>`).join(codeHtml);
    text = text.split(ph).join(codeHtml);
  });
  // Clean up empty paragraphs
  text = text.replace(/<p class="md-p">\s*<\/p>/g, '');
  text = text.replace(/<p class="md-p"><br>\s*<\/p>/g, '');
  return text;
}
function copyCodeBlock(btn, uid) {
  const pre = document.getElementById(uid);
  if (!pre) return;
  navigator.clipboard.writeText(pre.textContent.trim()).then(() => {
    btn.classList.add('copied');
    btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Copied!`;
    setTimeout(() => {
      btn.classList.remove('copied');
      btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Copy`;
    }, 2200);
  }).catch(() => showToast('⚠ Copy failed'));
}
/* ─── API KEY MANAGEMENT ─────────────────────────────────────────── */
function saveApiKey() {
  const input  = document.getElementById('apiKeyInput');
  const key    = input.value.trim();
  const status = document.getElementById('apiStatus');
  if (!key.startsWith('gsk_') || key.length < 20) {
    status.textContent = '❌ Invalid format. Groq keys start with "gsk_".';
    status.className = 'api-status err';
    return;
  }
  groqApiKey = key;
  localStorage.setItem('campuspilot_groq_key', key);
  input.value = '';
  status.textContent = '✅ Key saved! Live Groq AI is now active.';
  status.className = 'api-status ok';
}
function loadSavedKey() {
  const saved  = localStorage.getItem('campuspilot_groq_key');
  const status = document.getElementById('apiStatus');
  if (saved) {
    groqApiKey = saved;
    status.textContent = '✅ Saved key loaded. Live Groq AI is active.';
    status.className = 'api-status ok';
  }
}
/* ─── AGENT SELECTION ────────────────────────────────────────────── */
function selectAgent(btn) {
  document.querySelectorAll('.agent-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const key = btn.dataset.agent;
  setActiveAgent(key, true);
}
function setActiveAgent(key, showMessage = false) {
  activeAgent = key;
  const agent = AGENTS[key];
  // Update UI labels
  document.getElementById('activeAgentLabel').textContent = agent.fullLabel;
  document.querySelector('.ai-avatar').textContent = agent.avatar;
  // Dynamic theme color
  document.documentElement.style.setProperty('--chat-accent', agent.color);
  document.documentElement.style.setProperty('--chat-rgb', agent.rgb);
  // Quick prompts
  renderQuickPrompts(key);
  // CGPA widget button visibility
  const cgpaToggle = document.getElementById('cgpaWidgetToggle');
  if (cgpaToggle) cgpaToggle.style.display = key === 'cgpa' ? 'inline-flex' : 'none';
  // Close CGPA panel if switching away
  if (key !== 'cgpa') {
    document.getElementById('cgpaPanel')?.classList.remove('open');
  }
  if (showMessage) {
    appendMessage('bot',
      renderMarkdown(`**${agent.fullLabel} activated!** ✨\n\nI'm now specialized for **${getAgentDomain(key)}**.\n\nPick a quick prompt below or ask me anything! 🎯`),
      key
    );
  }
}
function selectAgentSilent(key) {
  document.querySelectorAll('.agent-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.agent === key)
  );
  setActiveAgent(key, false);
}
function getAgentDomain(key) {
  return {
    general: 'all academic & career topics',
    study:   'study planning & concept mastery',
    planner: 'scheduling & time management',
    career:  'career guidance & placement prep',
    coding:  'programming & problem solving',
    resume:  'resume review & optimization',
    cgpa:    'CGPA calculations & grade planning',
  }[key] || 'your queries';
}
/* ─── QUICK PROMPTS ──────────────────────────────────────────────── */
function renderQuickPrompts(key) {
  const prompts   = AGENT_QUICK_PROMPTS[key] || AGENT_QUICK_PROMPTS.general;
  const container = document.getElementById('quickPrompts');
  if (!container) return;
  container.innerHTML = prompts.map(p =>
    `<button class="quick-prompt-btn" onclick="insertPrompt(${JSON.stringify(p.prompt)})">${p.label}</button>`
  ).join('');
}
/* ─── MESSAGE HELPERS ────────────────────────────────────────────── */
function getTimestamp() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
function appendMessage(type, html, agentKeyOverride = null) {
  const chatBox = document.getElementById('chatBox');
  const msgId   = 'msg_' + (++messageCount);
  const div     = document.createElement('div');
  if (type === 'user') {
    div.className = 'user-msg';
    div.innerHTML = `
      <div class="msg-bubble user-bubble">
        <div class="msg-content">${html}</div>
        <div class="msg-meta"><span class="msg-time">${getTimestamp()}</span></div>
      </div>`;
  } else {
    const key   = agentKeyOverride || activeAgent;
    const agent = AGENTS[key] || AGENTS.general;
    div.className = 'bot-msg';
    div.id = msgId;
    div.innerHTML = `
      <div class="bot-avatar" style="background:${agent.gradient}">${agent.avatar}</div>
      <div class="msg-bubble bot-bubble">
        <div class="msg-agent-label">${agent.fullLabel}</div>
        <div class="msg-content">${html}</div>
        <div class="msg-meta">
          <span class="msg-time">${getTimestamp()}</span>
          <div class="msg-actions">
            <button class="msg-act-btn" title="Copy message" onclick="copyMessage('${msgId}')">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            </button>
            <button class="msg-act-btn react-btn" title="Helpful" onclick="reactMessage(this,'👍')">👍</button>
            <button class="msg-act-btn react-btn" title="Not helpful" onclick="reactMessage(this,'👎')">👎</button>
          </div>
        </div>
      </div>`;
  }
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
  // Entrance animation
  requestAnimationFrame(() => div.classList.add('msg-visible'));
  return div;
}
function copyMessage(msgId) {
  const el = document.getElementById(msgId);
  if (!el) return;
  const txt = el.querySelector('.msg-content')?.innerText?.trim() || '';
  navigator.clipboard.writeText(txt).then(() => showToast('📋 Message copied!'));
}
function reactMessage(btn, emoji) {
  const wasActive = btn.classList.contains('reacted');
  btn.closest('.msg-actions')?.querySelectorAll('.react-btn').forEach(b => b.classList.remove('reacted'));
  if (!wasActive) {
    btn.classList.add('reacted');
    showToast(emoji === '👍' ? '👍 Glad that was helpful!' : '👎 Thanks for the feedback!');
  }
}
function showTyping() {
  const chatBox = document.getElementById('chatBox');
  const agent   = AGENTS[activeAgent] || AGENTS.general;
  const div     = document.createElement('div');
  div.className = 'bot-msg typing-msg';
  div.id = 'typingIndicator';
  div.innerHTML = `
    <div class="bot-avatar" style="background:${agent.gradient}">${agent.avatar}</div>
    <div class="msg-bubble bot-bubble">
      <div class="typing-dots"><span></span><span></span><span></span></div>
    </div>`;
  chatBox.appendChild(div);
  requestAnimationFrame(() => div.classList.add('msg-visible'));
  chatBox.scrollTop = chatBox.scrollHeight;
}
function removeTyping() {
  document.getElementById('typingIndicator')?.remove();
}
/* ─── GROQ API CALL ──────────────────────────────────────────────── */
async function callGroqAPI(userMessage) {
  const agent = AGENTS[activeAgent];
  const messages = [
    { role: 'system', content: agent.systemPrompt },
    ...chatHistory.slice(-12),
    { role: 'user', content: userMessage },
  ];
  const res = await fetch('', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${groqApiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages,
      temperature: 0.75,
      max_tokens: 1800,
      stream: false,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `API error ${res.status}`);
  }
  const data = await res.json();
  return data.choices[0].message.content;
}
/* ─── SEND MESSAGE ───────────────────────────────────────────────── */
async function sendMessage() {
  if (isThinking) return;
  const input   = document.getElementById('userInput');
  const sendBtn = document.getElementById('sendBtn');
  const text    = input.value.trim();
  if (!text) return;
  // Auto-route from general
  if (activeAgent === 'general') {
    const detected = detectIntent(text);
    if (detected) selectAgentSilent(detected);
  }
  appendMessage('user', escapeHtml(text));
  chatHistory.push({ role: 'user', content: text });
  input.value = '';
  input.style.height = '48px';
  updateCharCount();
  isThinking = true;
  sendBtn.disabled = true;
  sendBtn.classList.add('loading');
  showTyping();
  try {
    let reply;
    if (groqApiKey) {
      reply = await callGroqAPI(text);
    } else {
      await new Promise(r => setTimeout(r, 900 + Math.random() * 700));
      reply = getDemoResponse(activeAgent);
    }
    removeTyping();
    appendMessage('bot', renderMarkdown(reply));
    chatHistory.push({ role: 'assistant', content: reply });
  } catch (err) {
    removeTyping();
    appendMessage('bot', renderMarkdown(
      `**⚠️ Connection Error**\n\nUnable to reach Groq AI: *${err.message}*\n\n**Try:**\n- Check your API key is valid\n- Verify your internet connection\n- Get a new key at console.groq.com`
    ));
  }
  isThinking = false;
  sendBtn.disabled = false;
  sendBtn.classList.remove('loading');
  input.focus();
}
/* ─── INPUT HELPERS ──────────────────────────────────────────────── */
function handleKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
}
function autoResize(el) {
  el.style.height = '48px';
  el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  updateCharCount();
}
function updateCharCount() {
  const input   = document.getElementById('userInput');
  const counter = document.getElementById('charCount');
  if (!counter || !input) return;
  const n = input.value.length;
  counter.textContent = n > 0 ? `${n}` : '';
  counter.style.opacity = n > 0 ? '1' : '0';
}
function insertPrompt(text) {
  const input = document.getElementById('userInput');
  input.value = text;
  input.focus();
  input.setSelectionRange(text.length, text.length);
  autoResize(input);
}
/* ─── CHAT ACTIONS ───────────────────────────────────────────────── */
function clearChat() {
  document.getElementById('chatBox').innerHTML = '';
  chatHistory = [];
  messageCount = 0;
  appendMessage('bot', renderMarkdown(
    `**Chat cleared!** Fresh start. 🚀\n\nAsk me anything about ${getAgentDomain(activeAgent)}.`
  ));
}
function copyLastReply() {
  const items = document.querySelectorAll('.bot-msg .msg-content');
  if (!items.length) { showToast('No replies to copy yet.'); return; }
  navigator.clipboard.writeText(items[items.length - 1].innerText.trim())
    .then(() => showToast('📋 Last reply copied!'))
    .catch(() => showToast('⚠ Copy failed'));
}
function exportChat() {
  const bubbles = document.querySelectorAll('.user-msg, .bot-msg');
  if (!bubbles.length) { showToast('Nothing to export yet.'); return; }
  let out = `CampusPilot AI — Chat Export\nDate: ${new Date().toLocaleString()}\n${'═'.repeat(50)}\n\n`;
  bubbles.forEach(m => {
    const isUser = m.classList.contains('user-msg');
    const content = m.querySelector('.msg-content');
    const time    = m.querySelector('.msg-time');
    out += `[${isUser ? 'You' : 'CampusPilot AI'}]${time ? '  ' + time.textContent : ''}\n`;
    out += (content ? content.innerText : m.innerText).trim() + '\n\n';
  });
  const a    = document.createElement('a');
  a.href     = URL.createObjectURL(new Blob([out], { type: 'text/plain' }));
  a.download = `campuspilot-chat-${Date.now()}.txt`;
  a.click();
  showToast('⬇ Chat exported!');
}
/* ─── CGPA CALCULATOR ────────────────────────────────────────────── */
function toggleCGPAPanel() {
  document.getElementById('cgpaPanel').classList.toggle('open');
}
function addSubjectRow(name = '', gradeVal = '8', credits = '3') {
  const tbody = document.getElementById('subjectRows');
  const row   = document.createElement('tr');
  row.innerHTML = `
    <td><input type="text" class="cgpa-field" placeholder="e.g. Mathematics" value="${escapeHtml(name)}"/></td>
    <td>
      <select class="cgpa-field cgpa-grade-sel">
        <option value="10" ${gradeVal==='10'?'selected':''}>O (10)</option>
        <option value="9"  ${gradeVal==='9' ?'selected':''}>A+ (9)</option>
        <option value="8"  ${gradeVal==='8' ?'selected':''}>A (8)</option>
        <option value="7"  ${gradeVal==='7' ?'selected':''}>B+ (7)</option>
        <option value="6"  ${gradeVal==='6' ?'selected':''}>B (6)</option>
        <option value="5"  ${gradeVal==='5' ?'selected':''}>C (5)</option>
        <option value="4"  ${gradeVal==='4' ?'selected':''}>P (4)</option>
        <option value="0"  ${gradeVal==='0' ?'selected':''}>F (0)</option>
      </select>
    </td>
    <td><input type="number" class="cgpa-field cgpa-credits" value="${credits}" min="1" max="6" /></td>
    <td><button class="cgpa-del" onclick="this.closest('tr').remove(); recalcCGPA();" title="Remove">✕</button></td>`;
  tbody.appendChild(row);
  row.querySelectorAll('.cgpa-grade-sel, .cgpa-credits').forEach(el =>
    el.addEventListener('input', recalcCGPA)
  );
  recalcCGPA();
}
function recalcCGPA() {
  const rows = document.querySelectorAll('#subjectRows tr');
  let totalPoints = 0, totalCredits = 0;
  rows.forEach(row => {
    const gp = parseFloat(row.querySelector('.cgpa-grade-sel')?.value) || 0;
    const cr = parseFloat(row.querySelector('.cgpa-credits')?.value)   || 0;
    totalPoints  += gp * cr;
    totalCredits += cr;
  });
  const sgpa = totalCredits > 0 ? (totalPoints / totalCredits) : null;
  // Cumulative
  const prevCGPA    = parseFloat(document.getElementById('prevCGPA')?.value)    || 0;
  const prevCredits = parseFloat(document.getElementById('prevCredits')?.value) || 0;
  let cumCGPA = null;
  if (sgpa !== null && prevCGPA > 0 && prevCredits > 0) {
    cumCGPA = (prevCGPA * prevCredits + totalPoints) / (prevCredits + totalCredits);
  }
  const result = document.getElementById('cgpaResult');
  if (!result) return;
  const fmt = v => v !== null ? v.toFixed(2) : '—';
  const pct = sgpa !== null ? (sgpa * 9.5).toFixed(1) + '%' : '—';
  result.innerHTML = `
    <div class="cgpa-stat-grid">
      <div class="cgpa-stat"><div class="cgpa-stat-val">${fmt(sgpa)}</div><div class="cgpa-stat-lbl">Semester GPA</div></div>
      <div class="cgpa-stat"><div class="cgpa-stat-val">${pct}</div><div class="cgpa-stat-lbl">Percentage (~)</div></div>
      <div class="cgpa-stat"><div class="cgpa-stat-val">${totalCredits}</div><div class="cgpa-stat-lbl">Total Credits</div></div>
      ${cumCGPA !== null ? `<div class="cgpa-stat highlight"><div class="cgpa-stat-val">${fmt(cumCGPA)}</div><div class="cgpa-stat-lbl">Cumulative CGPA</div></div>` : ''}
    </div>`;
  // Progress bar
  const bar = document.getElementById('cgpaBar');
  if (bar && sgpa !== null) {
    const pct10 = (sgpa / 10) * 100;
    bar.style.width = pct10 + '%';
    bar.style.background =
      sgpa >= 8.5 ? 'var(--accent-teal)' :
      sgpa >= 7   ? '#38bdf8' :
      sgpa >= 5   ? 'var(--accent-amber)' : 'var(--accent-pink)';
  }
}
function sendCGPAToChat() {
  const rows = document.querySelectorAll('#subjectRows tr');
  if (!rows.length) { showToast('Add subjects first!'); return; }
  let msg = 'Calculate my CGPA with these grades:\n\n';
  rows.forEach(row => {
    const name = row.querySelector('input[type="text"]')?.value || 'Subject';
    const sel  = row.querySelector('.cgpa-grade-sel');
    const cr   = row.querySelector('.cgpa-credits')?.value || '3';
    const g    = sel ? sel.options[sel.selectedIndex].text : 'A (8)';
    msg += `- ${name || 'Subject'}: ${g}, ${cr} credits\n`;
  });
  const pc = document.getElementById('prevCGPA')?.value;
  const px = document.getElementById('prevCredits')?.value;
  if (pc && px) msg += `\nPrevious cumulative CGPA: ${pc} over ${px} credits.`;
  msg += '\n\nPlease show the calculation step by step.';
  toggleCGPAPanel();
  insertPrompt(msg);
  sendMessage();
}
/* ─── TOAST ──────────────────────────────────────────────────────── */
let toastTimer;
function showToast(msg) {
  let toast = document.getElementById('toastMsg');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toastMsg';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}
/* ─── SCROLL & MOBILE NAV ────────────────────────────────────────── */
function scrollToChat() {
  document.getElementById('chat').scrollIntoView({ behavior: 'smooth' });
  setTimeout(() => document.getElementById('userInput').focus(), 650);
}
function toggleMobileNav() {
  document.querySelector('nav ul').classList.toggle('mobile-open');
  document.querySelector('.hamburger').classList.toggle('active');
}
/* ─── NAVBAR ─────────────────────────────────────────────────────── */
function initNavbar() {
  const nav      = document.getElementById('navbar');
  const links    = document.querySelectorAll('.nav-link');
  const sections = ['hero', 'features', 'workflow', 'chat'];
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 40);
    let current = '';
    sections.forEach(id => {
      const el = document.getElementById(id);
      if (el && window.scrollY >= el.offsetTop - 130) current = id;
    });
    links.forEach(link => {
      link.classList.toggle('active', link.getAttribute('href').replace('#', '') === current);
    });
  }, { passive: true });
  // Close mobile nav on link click
  links.forEach(link => link.addEventListener('click', () => {
    document.querySelector('nav ul').classList.remove('mobile-open');
    document.querySelector('.hamburger')?.classList.remove('active');
  }));
}
/* ─── SCROLL REVEAL ──────────────────────────────────────────────── */
function initReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -50px 0px' });
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  // Stagger children
  document.querySelectorAll('.reveal-stagger').forEach(parent => {
    [...parent.children].forEach((child, i) => {
      child.style.transitionDelay = `${i * 80}ms`;
      observer.observe(child);
    });
  });
}
/* ─── PARTICLES ──────────────────────────────────────────────────── */
function initParticles() {
  const canvas = document.createElement('canvas');
  canvas.id = 'particles';
  Object.assign(canvas.style, {
    position: 'fixed', top: 0, left: 0,
    width: '100%', height: '100%',
    pointerEvents: 'none', zIndex: '0', opacity: '0.3',
  });
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  let W, H, pts = [];
  function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
  function mkPt() {
    return {
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() * 1.6 + 0.4,
      vx: (Math.random() - 0.5) * 0.16,
      vy: (Math.random() - 0.5) * 0.16,
      a: Math.random() * 0.45 + 0.07,
    };
  }
  resize();
  for (let i = 0; i < 90; i++) pts.push(mkPt());
  window.addEventListener('resize', resize, { passive: true });
  (function animate() {
    ctx.clearRect(0, 0, W, H);
    pts.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = W; if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(56,189,248,${p.a})`;
      ctx.fill();
    });
    requestAnimationFrame(animate);
  })();
}
/* ─── INIT ───────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initReveal();
  initParticles();
  loadSavedKey();
  renderQuickPrompts('general');
  document.documentElement.style.setProperty('--chat-accent', AGENTS.general.color);
  document.documentElement.style.setProperty('--chat-rgb', AGENTS.general.rgb);
  // API key enter to save
  document.getElementById('apiKeyInput')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') saveApiKey();
  });
  // CGPA widget init
  const subjectRows = document.getElementById('subjectRows');
  if (subjectRows) {
    addSubjectRow('Mathematics',  '9', '4');
    addSubjectRow('Data Structures','8','4');
    addSubjectRow('OS',           '7', '3');
    recalcCGPA();
    document.getElementById('prevCGPA')?.addEventListener('input', recalcCGPA);
    document.getElementById('prevCredits')?.addEventListener('input', recalcCGPA);
  }
  if (window.location.hash === '#chat') {
    setTimeout(() => document.getElementById('userInput')?.focus(), 400);
  }
});
