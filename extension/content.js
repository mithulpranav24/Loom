const BACKEND_URL = "https://katerine-unreputed-dora.ngrok-free.dev/check";
const CHAR_THRESHOLD = 15;
let isPopupVisible = false;
let chatHistory = [];
let currentDraftText = "";
let currentUrl = window.location.href;

function formatResponse(text) {
    const codeBlockRegex = /```([\w-]*)\n([\s\S]*?)\n```/g;
    text = text.replace(codeBlockRegex, (match, lang, code) => `<pre class="code-block"><code>${code.trim()}</code></pre>`);
    text = text.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/\n/g, '<br>');
    return text;
}


function getCleanUrl() {
    let url = window.location.href;
    if (url.includes("youtube.com/watch")) {
        const vMatch = url.match(/[?&]v=([^&]+)/);
        return vMatch ? `https://www.youtube.com/watch?v=${vMatch[1]}` : url;
    }
    if (url.includes("reddit.com/r/")) {
        let clean = url.split('?')[0];
        if (clean.includes("/comment/")) clean = clean.split("/comment/")[0];
        return clean.replace(/\/+$/, ''); 
    }
    return url;
}

function resetLoom(forceHide = false) {
    chatHistory = [];
    currentDraftText = "";
    const historyDiv = document.getElementById('chat-history');
    if (historyDiv) historyDiv.innerHTML = `<div class="ai-msg">Loom is ready. I'll watch the thread context for you.</div>`;
    
    document.getElementById('action-area').style.display = 'flex';
    document.getElementById('chat-area').style.display = 'none';
    document.getElementById('reanalyze-btn').style.display = 'none';

    if (forceHide) {
        document.getElementById('loom-popup').style.display = 'none';
        isPopupVisible = false;
    }
}

function initUI() {
    if (document.getElementById('loom-popup')) return;

    const popup = document.createElement('div');
    popup.id = "loom-popup";
    popup.innerHTML = `
        <div class="header">
            <div class="title">Loom</div>
            <div class="header-btns">
                <button id="reset-btn" title="Reset All" class="circle-btn">↺</button>
                <button id="close-btn" class="close-btn">×</button>
            </div>
        </div>
        <div id="chat-history" class="chat-history">
            <div class="ai-msg">Draft detected. Ready to check for redundancy?</div>
        </div>
        
        <div id="action-area" class="input-container">
            <button id="analyze-btn" class="primary-btn">Analyze Draft</button>
        </div>
        
        <div id="chat-area" class="input-container">
            <input type="text" id="chat-input" placeholder="Ask follow-up...">
            <button id="reanalyze-btn" class="mini-verify-btn">Verify Edit</button>
            <button id="send-btn" class="send-btn">Send</button>
        </div>
    `;
    document.body.appendChild(popup);

    const style = document.createElement('style');
    style.textContent = `
        #loom-popup {
            position: fixed; bottom: 24px; right: 24px; z-index: 2147483647;
            width: 380px; height: 520px; display: none; flex-direction: column;
            background: rgba(10, 15, 35, 0.98); backdrop-filter: blur(25px);
            border: 1px solid rgba(100, 160, 255, 0.25); border-radius: 20px;
            box-shadow: 0 24px 60px rgba(0,0,0,0.6); overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }
        .header { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; background: rgba(255,255,255,0.03); border-bottom: 1px solid rgba(255,255,255,0.08); }
        .title { font-size: 1.55rem; font-weight: 900; background: linear-gradient(90deg, #00f0ff, #7b55ff); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .header-btns { display: flex; gap: 10px; }
        .circle-btn { background: none; border: none; color: #a0b0ff; cursor: pointer; font-size: 17px; }
        .chat-history { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px; scroll-behavior: smooth; }
        .ai-msg, .user-msg { padding: 11px 15px; border-radius: 16px; font-size: 13.5px; max-width: 86%; line-height: 1.45; }
        .ai-msg { background: rgba(255,255,255,0.08); color: #eef; align-self: flex-start; border-bottom-left-radius: 4px; }
        .user-msg { background: linear-gradient(135deg, #00d9ff, #7b55ff); color: white; align-self: flex-end; border-bottom-right-radius: 4px; }
        .input-container { padding: 10px 12px; display: flex; align-items: center; gap: 8px; background: rgba(0,0,0,0.25); border-top: 1px solid rgba(255,255,255,0.08); }
        .primary-btn { width: 100%; padding: 11px; background: #00f0ff; color: #000; border: none; border-radius: 12px; font-weight: 800; cursor: pointer; transition: all 0.18s; }
        .primary-btn:hover { background: #fff; transform: translateY(-1px); }
        #chat-input { flex: 1; min-width: 0; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.12); border-radius: 10px; color: white; padding: 9px 12px; outline: none; font-size: 13px; }
        .mini-verify-btn { background: rgba(100, 255, 255, 0.09); border: 1px solid #00e0ff; color: #00f0ff; font-size: 11px; padding: 7px 11px; border-radius: 8px; cursor: pointer; font-weight: 700; white-space: nowrap; flex-shrink: 0; }
        .send-btn { background: #7b55ff; color: white; border: none; padding: 7px 14px; border-radius: 8px; font-weight: 700; cursor: pointer; flex-shrink: 0; }
        .close-btn { background: none; border: none; color: #889; font-size: 26px; cursor: pointer; line-height: 1; }
        #chat-area { display: none; }
    `;
    document.head.appendChild(style);

    const handleAction = async (text, mode = "chat") => {
        if (!text.trim()) return;
        const historyDiv = document.getElementById('chat-history');
        
        if (mode === "analyze") {
            historyDiv.innerHTML += `<div class="user-msg"><b>Initial Draft:</b><br>"${text}"</div>`;
            document.getElementById('action-area').style.display = 'none';
            document.getElementById('chat-area').style.display = 'flex';
            document.getElementById('reanalyze-btn').style.display = 'inline-block';
        } else if (mode === "reanalyze") {
            historyDiv.innerHTML += `<div class="user-msg"><b>Updated Draft:</b><br>"${text}"</div>`;
        } else {
            historyDiv.innerHTML += `<div class="user-msg">${text}</div>`;
        }
        
        historyDiv.scrollTop = historyDiv.scrollHeight;
        const loadingId = 'L-' + Date.now();
        historyDiv.innerHTML += `<div id="${loadingId}" class="ai-msg">Weaving insights...</div>`;

        try {
            const response = await fetch(BACKEND_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
                body: JSON.stringify({ 
                    draft: text, 
                    url: getCleanUrl(), 
                    history: chatHistory 
                })
            });
            const result = await response.json();
            document.getElementById(loadingId).innerHTML = formatResponse(result.analysis);
            chatHistory.push({ role: "user", content: text });
            chatHistory.push({ role: "model", content: result.analysis });
        } catch (e) {
            document.getElementById(loadingId).innerText = "Loom Backend Offline.";
        }
        historyDiv.scrollTop = historyDiv.scrollHeight;
    };

    document.getElementById('analyze-btn').onclick = () => handleAction(currentDraftText, "analyze");
    document.getElementById('reanalyze-btn').onclick = () => handleAction(currentDraftText, "reanalyze");
    document.getElementById('send-btn').onclick = () => {
        const input = document.getElementById('chat-input');
        handleAction(input.value, "chat");
        input.value = "";
    };
    document.getElementById('reset-btn').onclick = () => resetLoom(false);
    document.getElementById('close-btn').onclick = () => resetLoom(true);
}


setInterval(() => {
    if (window.location.href !== currentUrl) {
        currentUrl = window.location.href;
        resetLoom(true);
    }
}, 1500);

document.addEventListener('input', (e) => {
    const target = e.target;
    let isEditor = false;

    if (window.location.href.includes("reddit.com")) {
        isEditor = target.matches(
            '[role="textbox"], ' +
            'textarea, ' +
            '.public-DraftEditor-content, ' +
            '[contenteditable="true"], ' +
            '.RichTextEditor-root textarea, ' +
            '.markdown-editor textarea'
        );
    } else {
        isEditor = (
            target.id === 'contenteditable-root' ||
            target.getAttribute('contenteditable') === 'true' ||
            target.tagName === 'TEXTAREA'
        );
    }

    if (isEditor) {
        const text = (target.innerText || target.value || "").trim();
        if (text === "Add a comment..." || text === "Create a post..." || text.length < CHAR_THRESHOLD) return;

        currentDraftText = text;
        
        if (!isPopupVisible) {
            initUI();
            document.getElementById('loom-popup').style.display = 'flex';
            isPopupVisible = true;
        }
    }
}, true);