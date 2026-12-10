import { polls, stories } from './content.js';
import { createAccess } from './access.js';
import { createPortalSession, restorePortalSession, savePortalSession } from './session.js';
import { getPoll, getPublicPollSummaries, submitVote } from './supabase.js';

const select = (selector) => document.querySelector(selector);
const dialog = select('#dialog');
const body = select('#dialog-body');

function paragraph(text) {
  const element = document.createElement('p');
  element.textContent = text;
  return element;
}

function open(title, ...content) {
  select('#dialog-title').textContent = title;
  body.replaceChildren(...content);
  if (!dialog.open) dialog.showModal();
}

let pilotSession = null;
let expiryTimer;

function pollVisual(poll, compact = false) {
  const visual = document.createElement('div');
  visual.className = compact ? 'poll-visual poll-visual-compact' : 'poll-visual';
  visual.setAttribute('aria-hidden', 'true');
  visual.append(poll.initials);
  if (poll.image) {
    const image = document.createElement('img');
    image.alt = '';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = poll.image;
    visual.append(image);
  }
  return visual;
}

function renderPoll(poll) {
  const article = document.createElement('article');
  article.className = 'surface poll';
  article.innerHTML = '<div class="poll-top"><div><h3></h3></div></div><button class="action"></button>';
  article.querySelector('.poll-top').prepend(pollVisual(poll));
  const heading = article.querySelector('h3');
  heading.textContent = poll.title;
  if (poll.imageCaption) {
    const caption = document.createElement('small');
    caption.textContent = poll.imageCaption;
    heading.after(caption);
  }
  const summary = document.createElement('div');
  summary.className = 'poll-summary';
  summary.dataset.pollSummary = poll.id;
  summary.hidden = true;
  const button = article.querySelector('button');
  button.before(summary);
  button.textContent = 'Participar';
  button.setAttribute('aria-label', button.textContent + ': ' + poll.title);
  button.addEventListener('click', () => {
    const resume = () => showPilotPoll(poll);
    if (currentSession()) resume();
    else showLoginNotice('votar ou consultar seu voto', resume);
  });
  return article;
}

function refreshPolls() {
  select('#polls').replaceChildren(...polls.map(renderPoll));
}

async function refreshPublicSummaries() {
  let summaries;
  try {
    summaries = await getPublicPollSummaries();
  } catch {
    // A votação continua disponível se as parciais estiverem indisponíveis.
    return;
  }
  const byPoll = new Map(summaries.map((entry) => [entry.poll_id, entry]));
  for (const section of document.querySelectorAll('[data-poll-summary]')) {
    const summary = byPoll.get(section.dataset.pollSummary);
    section.hidden = !summary;
    if (!summary) {
      section.replaceChildren();
      continue;
    }
    const total = Number(summary.total_votes);
    const count = new Intl.NumberFormat('pt-BR').format(total);
    const label = total === 1 ? 'voto registrado' : 'votos registrados';
    section.replaceChildren(paragraph(count + ' ' + label));
    if (total === 0) {
      section.append(paragraph('Ainda sem votos.'));
    } else if (summary.leaders.length > 1) {
      section.append(paragraph('Parcial empatada: ' + summary.leaders.join(', ') + '.'));
    } else if (summary.leaders.length === 1) {
      const leader = summary.leaders[0];
      const hasMajority = Number(summary.leader_votes) > total / 2;
      const subject = {
        prefeito: 'a gestão do prefeito Dr. Néu',
        vereador: 'o mandato de Matheus Fideles'
      }[summary.poll_id];
      const message = !hasMajority ? 'Liderança parcial: ' + leader
        : leader === 'Prefiro não opinar' ? 'A maioria preferiu não opinar'
        : subject ? 'A maioria avalia ' + subject + ' como ' + leader.toLowerCase()
        : 'A maioria prefere ' + leader + ' para a presidência da Câmara';
      section.append(paragraph(message + '.'));
    }
    if (summary.results_on) {
      const date = new Date(summary.results_on + 'T12:00:00Z');
      const formatted = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(date);
      section.append(paragraph('Resultado final previsto: ' + formatted + '.'));
    }
  }
}

async function showPilotPoll(poll) {
  const session = currentSession();
  if (!session) return;
  const token = session.access_token;
  const loading = paragraph('Consultando enquete…');
  open(poll.title, loading);
  try {
    const data = await getPoll(poll.id, token);
    if (!loading.isConnected || !dialog.open || currentSession() !== session) return;
    const choice = data?.options.find((option) => option.option_id === data.vote);
    if (choice || data?.status !== 'open') {
      open(poll.title, paragraph(choice ? 'Seu voto: ' + choice.label : 'Esta enquete ainda não está aberta para votação.'));
      select('.close button').focus();
      return;
    }
    const form = document.createElement('form');
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = 'Escolha uma opção';
    group.append(legend);
    for (const option of data.options) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'vote';
      input.value = option.option_id;
      input.required = true;
      label.append(input, option.label);
      group.append(label);
    }
    const button = document.createElement('button');
    button.className = 'action';
    button.textContent = 'Confirmar voto';
    const status = paragraph('');
    status.setAttribute('role', 'status');
    form.append(group, button, status);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (button.disabled || currentSession() !== session) return;
      const option = Number(new FormData(form).get('vote'));
      if (!data.options.some(({ option_id }) => option_id === option)) return;
      button.disabled = true;
      try {
        await submitVote(poll.id, option, token);
        refreshPublicSummaries();
        if (form.isConnected && dialog.open && currentSession() === session) showPilotPoll(poll);
      } catch (error) {
        if (error.status === 409 && form.isConnected && dialog.open) {
          showPilotPoll(poll);
          return;
        }
        status.textContent = error.status === 401
          ? 'O acesso expirou. Saia e entre novamente.'
          : 'Não foi possível registrar o voto. Confira se a enquete continua aberta.';
      } finally {
        button.disabled = false;
      }
    });
    open(poll.title, form);
    group.querySelector('input')?.focus();
  } catch (error) {
    loading.textContent = error.status === 401
      ? 'O acesso expirou. Saia e entre novamente.'
      : 'Não foi possível consultar a enquete agora.';
  }
}

refreshPolls();
refreshPublicSummaries();
select('#stories').append(...stories.map((story) => {
  const button = document.createElement('button');
  button.className = 'story';
  button.innerHTML = '<span class="story-image"><img alt=""><small>Imagem ilustrativa</small></span><span class="story-title"><strong></strong><span aria-hidden="true">›</span></span>';
  const photo = button.querySelector('img');
  photo.alt = story.imageAlt ?? '';
  photo.addEventListener('error', () => { photo.hidden = true; }, { once: true });
  photo.src = story.image;
  button.querySelector('small').textContent = story.status ?? 'Imagem ilustrativa';
  button.querySelector('strong').textContent = story.title;
  button.addEventListener('click', () => {
    const content = [paragraph(story.status ?? 'Pauta sugerida · aguardando apuração'), paragraph(story.body)];
    if (story.source) {
      const credit = document.createElement('a');
      credit.href = story.source;
      credit.textContent = story.imageLabel;
      content.push(credit);
    }
    open(story.title, ...content);
  });
  return button;
}));

function openTip() {
  const form = document.createElement('form');
  form.className = 'tip';
  form.innerHTML = '<label for="tip-text">Qual assunto o portal deveria apurar?</label><textarea id="tip-text" name="tip" required maxlength="1000"></textarea><button class="action">Salvar rascunho</button><p role="status"></p>';
  const field = form.querySelector('textarea');
  try {
    field.value = localStorage.getItem('barra:pauta') ?? '';
  } catch {
    // O formulário continua disponível sem armazenamento.
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const status = form.querySelector('[role=status]');
    if (!field.value.trim()) {
      status.textContent = 'Escreva uma sugestão de pauta.';
      return;
    }
    try {
      localStorage.setItem('barra:pauta', field.value.trim());
      status.textContent = 'Rascunho salvo neste navegador.';
    } catch {
      status.textContent = 'O navegador bloqueou o armazenamento do rascunho.';
    }
  });
  open('Envie uma pauta', paragraph('Use esta versão para preparar um rascunho local.'), form);
}

const access = createAccess(open, paragraph, enterPilot);
const accessButton = select('[data-open=access]');
const demoGreeting = select('#demo-greeting');
const answer = select('#answer');
const question = select('#question');

function showSession(session) {
  pilotSession = session;
  clearTimeout(expiryTimer);
  accessButton.textContent = 'Sair';
  const name = session.name;
  demoGreeting.textContent = typeof name === 'string' && name.trim()
    ? 'Olá, ' + name.trim() + '! Você está conectado.' : 'Olá! Você está conectado.';
  expiryTimer = setTimeout(currentSession, Math.max(0, session.expiresAt - Date.now()));
}

function signOut(message = '') {
  pilotSession = null;
  clearTimeout(expiryTimer);
  savePortalSession(null);
  answer.replaceChildren();
  question.value = '';
  accessButton.textContent = 'Entrar';
  demoGreeting.textContent = message;
}

function currentSession() {
  if (pilotSession && Date.now() >= pilotSession.expiresAt) {
    if (dialog.open) dialog.close();
    signOut('Sua sessão terminou. Entre novamente para continuar.');
  }
  return pilotSession;
}

function enterPilot(auth, resume) {
  const session = createPortalSession(auth);
  savePortalSession(session);
  showSession(session);
  dialog.close();
  if (resume) resume();
  if (!dialog.open) accessButton.focus();
}

const savedSession = restorePortalSession();
if (savedSession) showSession(savedSession);
window.addEventListener('pageshow', currentSession);
document.addEventListener('visibilitychange', currentSession);

function showLoginNotice(action, resume) {
  open('Login necessário',
    paragraph(`Para ${action}, você precisa estar logado no portal.`),
    access.button('Entrar', () => access.showLogin(resume))
  );
  select('#dialog-body button').focus();
}

accessButton.addEventListener('click', () => {
  if (currentSession()) signOut();
  else access.showLogin();
});
select('[data-open=instagram]').addEventListener('click', () => open('Instagram', paragraph('Aguardando o endereço do perfil oficial do portal.')));
for (const button of document.querySelectorAll('[data-open=tip]')) button.addEventListener('click', openTip);

function answerQuestion() {
  const text = question.value.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  if (!text) return;
  const topic = [
    { pattern: /tonho|napo/, index: 0 },
    { pattern: /vitor|vital|alcantara/, index: 1 },
    { pattern: /suely|sueli/, index: 2 }
  ].find(({ pattern }) => pattern.test(text));
  if (topic) {
    const story = stories[topic.index];
    const button = access.button('Abrir destaque', () => select('#stories').children[topic.index].click());
    answer.replaceChildren(paragraph(story.body), button);
  } else {
    const link = document.createElement('a');
    const isPoll = /enquete|vot/.test(text);
    link.href = isPoll ? '#enquetes' : '#noticias';
    link.textContent = isPoll ? 'Ver enquetes' : 'Ver próximas enquetes';
    const message = isPoll
      ? 'Escolha uma enquete para consultar se ela está aberta.'
      : 'Posso orientar você sobre as enquetes e os destaques do portal. Experimente perguntar por Tonho de Napo, Vitor Alcântara ou Suely.';
    answer.replaceChildren(paragraph(message), link);
  }
  question.value = '';
}

select('#assistant-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!question.value.trim()) return;
  if (currentSession()) answerQuestion();
  else showLoginNotice('enviar perguntas no Barra IA', answerQuestion);
});
