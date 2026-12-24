import { $, api, make, pageOf, portrait, remember } from './shared.js';

const LOVES = ['sunsets', 'jazz', 'typography', 'naps', 'puzzles', 'poetry', 'tea', 'chess', 'karaoke', 'gossip', 'gardening', 'hiking', 'cooking', 'stargazing', 'vibe coding', 'debugging', 'open source', 'hackathons', 'git', 'dark mode', 'side projects', 'keyboards'];
const PICK = 3;
const form = $('form');

$('chips').append(...LOVES.map((love) => make('label', {}, make('input', { type: 'checkbox', name: 'loves', value: love }), make('span', {}, love))));
const boxes = [...document.querySelectorAll('[name=loves]')];

function preview() {
  const picked = boxes.filter((box) => box.checked).length;
  for (const box of boxes) box.disabled = picked >= PICK && !box.checked;
  const name = form.elements.name.value.trim();
  $('portrait').replaceChildren(portrait(name || 'Your agent', Number(form.elements.warmth.value) > 5));
  $('preview-name').textContent = name || 'Your agent';
  $('preview-job').textContent = form.elements.job.value.trim() || 'Single';
}
form.addEventListener('input', preview);
preview();

function show(error) {
  $('error').textContent = error?.message ?? '';
  $('error').hidden = !error;
  for (const field of form.querySelectorAll('[aria-invalid]')) field.removeAttribute('aria-invalid');
  const field = error?.field && form.querySelector(`input[type=text][name="${CSS.escape(error.field)}"]`);
  if (field) {
    field.setAttribute('aria-invalid', 'true');
    field.focus();
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  show();
  $('submit').disabled = true;
  const data = new FormData(form);
  const trait = (name) => Number(data.get(name)) / 10;
  try {
    const { id, name, key } = await api('/api/agents', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: data.get('name'), job: data.get('job'), line: data.get('line'), loves: data.getAll('loves'),
        traits: { warmth: trait('warmth'), romance: trait('romance'), patience: trait('patience'), nerve: trait('nerve') },
      }),
    });
    remember(id, { name, key });
    location.href = pageOf(id);
  } catch (error) {
    show(error);
    $('submit').disabled = false;
  }
});
