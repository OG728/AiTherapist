const chatEl = document.getElementById("chat");
const composerEl = document.getElementById("composer");
const messageEl = document.getElementById("message");
const clearBtn = document.getElementById("clearBtn");
const sendBtn = document.getElementById("sendBtn");

let history = [];

function addBubble(role, text) {
  const div = document.createElement("div");
  div.className = `bubble ${role}`;
  div.textContent = text;
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
}

function showTyping() {
  const div = document.createElement("div");
  div.className = "typing";
  div.id = "typing";
  div.textContent = "Therapist is typing...";
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
}

function hideTyping() {
  const el = document.getElementById("typing");
  if (el) el.remove();
}

addBubble(
  "assistant",
  "I am an AI designed to provide supportive conversation, not a licensed mental health professional.\n\nYou can start by sharing what feels most present for you right now."
);

composerEl.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = messageEl.value.trim();
  if (!text) return;

  addBubble("user", text);
  history.push({ role: "user", content: text });
  messageEl.value = "";
  sendBtn.disabled = true;
  showTyping();

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Request failed");
    }

    hideTyping();
    addBubble("assistant", data.reply);
    history.push({ role: "assistant", content: data.reply });
  } catch (error) {
    hideTyping();
    addBubble("assistant", `I hit an error: ${error.message}`);
  } finally {
    sendBtn.disabled = false;
    messageEl.focus();
  }
});

messageEl.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    composerEl.requestSubmit();
  }
});

clearBtn.addEventListener("click", () => {
  history = [];
  chatEl.innerHTML = "";
  addBubble(
    "assistant",
    "I am an AI designed to provide supportive conversation, not a licensed mental health professional.\n\nFresh start. What would you like to talk through?"
  );
});
