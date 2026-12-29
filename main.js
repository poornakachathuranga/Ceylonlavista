import { startTripChat, saveTripRequest } from './firebase.js';

const byId = (id) => document.getElementById(id);
const chatPanel = byId('chat-panel');
const chatLauncher = byId('chat-launcher');
const chatBody = byId('chat-body');
const chatInput = byId('chat-input');
let chatSession = null;
let tripDraft = null;

const menu = document.querySelector('.menu-btn');
const nav = document.querySelector('.nav');
menu?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? '×' : '☰';
});
nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menu?.setAttribute('aria-expanded', 'false');
  if (menu) menu.textContent = '☰';
}));

const dateInput = byId('trip-date');
if (dateInput) {
  const now = new Date();
  dateInput.min = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

byId('trip-form')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const travelDate = dateInput.value;
  tripDraft = {
    interest: byId('interest').value,
    duration: byId('duration').value,
    travelDate: travelDate || null,
    travelers: byId('travelers').value
  };
  const dateText = travelDate
    ? `starting ${new Date(`${travelDate}T12:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}`
    : 'with flexible dates';
  byId('plan-summary').textContent = `We’ll shape a ${tripDraft.duration.toLowerCase()} trip focused on ${tripDraft.interest.toLowerCase()}, for ${tripDraft.travelers.toLowerCase()}, ${dateText}. Send the request below and the local team can follow up.`;
  const result = byId('plan-result');
  result.classList.add('show');
  result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

byId('trip-inquiry-form')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!tripDraft) return;
  const status = byId('trip-form-status');
  status.className = 'form-status';
  status.textContent = 'Sending your request…';
  const submitButton = event.currentTarget.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await saveTripRequest({
      ...tripDraft,
      name: String(form.get('name')).trim(),
      email: String(form.get('email')).trim(),
      phone: String(form.get('phone') || '').trim(),
      country: String(form.get('country') || '').trim(),
      contactMethod: String(form.get('contactMethod')),
      notes: String(form.get('notes') || '').trim(),
      consent: byId('trip-consent').checked
    });
    status.textContent = 'Thank you. Your trip request has been saved. Our local team can now review it.';
    formElement.reset();
  } catch (error) {
    console.error('Trip request could not be saved:', error);
    status.className = 'form-status error';
    status.textContent = error.message.includes('configuration')
      ? 'Firebase is not connected yet. The request has not been saved.'
      : 'We could not save this request yet. Please contact us on WhatsApp or try again later.';
  } finally {
    submitButton.disabled = false;
  }
});

function addMessage(text, role) {
  const message = document.createElement('div');
  message.className = `chat-msg ${role}`;
  message.textContent = text;
  chatBody.appendChild(message);
  chatBody.scrollTop = chatBody.scrollHeight;
}
function openChat() {
  chatPanel.classList.add('open');
  chatPanel.setAttribute('aria-hidden', 'false');
  chatLauncher.setAttribute('aria-expanded', 'true');
  setTimeout(() => chatInput.focus(), 100);
}
function closeChat() {
  chatPanel.classList.remove('open');
  chatPanel.setAttribute('aria-hidden', 'true');
  chatLauncher.setAttribute('aria-expanded', 'false');
}
chatLauncher?.addEventListener('click', () => chatPanel.classList.contains('open') ? closeChat() : openChat());
byId('chat-close')?.addEventListener('click', closeChat);

const whatsappNumber = import.meta.env.VITE_WHATSAPP_NUMBER || '';
const whatsappUrl = (text) => `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;

// The assistant only fills the form. The visitor still reviews it, consents and sends it.
function prepareTrip(args) {
  for (const [id, value] of [['interest', args.interest], ['duration', args.duration], ['travelers', args.travelers], ['trip-date', args.travelDate]]) {
    if (value) byId(id).value = value;
  }
  if (dateInput.value && dateInput.value < dateInput.min) dateInput.value = '';
  byId('trip-notes').value = (args.notes || '').slice(0, 500);
  byId('trip-form').requestSubmit();
  if (whatsappNumber) {
    const link = document.createElement('a');
    link.className = 'chat-msg bot';
    link.textContent = 'Send this plan on WhatsApp';
    link.href = whatsappUrl(`Hello, I am planning a Sri Lanka trip: ${byId('interest').value}, ${byId('duration').value}, ${byId('travelers').value}. ${byId('trip-notes').value}`);
    link.target = '_blank';
    link.rel = 'noopener';
    chatBody.appendChild(link);
  }
  return { formFilled: true, saved: false };
}

async function sendChat(text) {
  const message = (text || chatInput.value).trim();
  if (!message || document.querySelector('.chat-send').disabled) return;
  addMessage(message, 'user');
  chatInput.value = '';
  const sendButton = document.querySelector('.chat-send');
  sendButton.disabled = true;
  try {
    if (!chatSession) chatSession = startTripChat();
    let result = await chatSession.sendMessage(message);
    const calls = result.response.functionCalls();
    if (calls?.length) {
      result = await chatSession.sendMessage(calls.map((call) => ({
        functionResponse: { id: call.id, name: call.name, response: prepareTrip(call.args) }
      })));
    }
    addMessage(result.response.text() || 'I’m not sure yet. Please try asking in another way.', 'bot');
  } catch (error) {
    console.error('AI chat request failed:', error);
    addMessage(error.message.includes('App Check')
      ? 'The AI connection is waiting for App Check setup. Please try again after the site security key is added.'
      : 'The AI assistant is not connected yet. You can still send a trip request using the form above.', 'bot');
  } finally {
    sendButton.disabled = false;
  }
}
byId('chat-form')?.addEventListener('submit', (event) => { event.preventDefault(); sendChat(); });
chatBody.querySelectorAll('.chat-chip').forEach((chip) => chip.addEventListener('click', () => sendChat(chip.textContent)));

document.querySelectorAll('.whatsapp-link').forEach((link) => {
  if (whatsappNumber) {
    link.href = whatsappUrl('Hello, I am planning a Sri Lanka trip.');
    link.target = '_blank';
    link.rel = 'noopener';
  } else {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const note = byId('wa-note');
      note.classList.add('show');
      setTimeout(() => note.classList.remove('show'), 5000);
    });
  }
});
const socialKeys = ['facebook', 'instagram', 'youtube', 'tiktok'];
for (const key of socialKeys) {
  const url = import.meta.env[`VITE_SOCIAL_${key.toUpperCase()}`];
  document.querySelectorAll(`[data-social="${key}"]`).forEach((link) => {
    if (url) { link.href = url; link.target = '_blank'; link.rel = 'noopener'; }
  });
}

