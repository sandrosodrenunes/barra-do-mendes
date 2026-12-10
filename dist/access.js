import {
  checkSupabaseConnection, registerAccount, residentAccountsEnabled, sendRecoveryCode,
  signIn, updatePassword, verifyEmailCode
} from './supabase.js';

export function createAccess(open, paragraph, enterPilot) {
  const introduction = () => paragraph('Cadastro e login em preparação. Os dados preenchidos aqui não são enviados nem salvos.');
  function button(label, action) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'action';
    element.textContent = label;
    element.addEventListener('click', action);
    return element;
  }

  function showLogin(resume) {
    const form = document.createElement('form');
    form.className = 'access-form';
    form.innerHTML = `
      <label for="login-email">E-mail</label>
      <input id="login-email" type="email" required maxlength="254" autocomplete="username">
      <label for="login-password">Senha</label>
      <input id="login-password" type="password" required autocomplete="current-password">
      <button class="action" type="submit">Entrar</button>
      <p role="status"></p>
    `;
    const email = form.querySelector('#login-email');
    const password = form.querySelector('#login-password');
    const status = form.querySelector('[role=status]');
    const submit = form.querySelector('[type=submit]');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      status.textContent = 'Entrando…';
      const secret = password.value;
      password.value = '';
      try {
        const session = await signIn(email.value.trim(), secret);
        if (form.isConnected && document.querySelector('#dialog').open) enterPilot(session, resume);
      } catch (error) {
        status.textContent = [400, 401, 403].includes(error.status)
          ? 'Não foi possível entrar. Confira o e-mail e a senha.'
          : 'Não foi possível conectar agora. Tente novamente.';
      } finally {
        submit.disabled = false;
      }
    });
    const connection = paragraph('Verificando a conexão com o Supabase…');
    connection.setAttribute('role', 'status');
    open('Entrar', paragraph(residentAccountsEnabled ? 'Entre com seu e-mail e senha.' : 'Acesso para contas piloto cadastradas no Supabase.'), connection, form,
      actions(button('Esqueci minha senha', showRecovery), button('Criar conta', () => showSignup(resume))));
    dialogCleanup(form, () => { password.value = ''; });
    email.focus();

    const showConnection = (connected) => {
      connection.textContent = connected
        ? 'Supabase conectado.'
        : 'Não foi possível confirmar a conexão com o Supabase.';
    };
    checkSupabaseConnection().then(showConnection, () => showConnection(false));
  }

  function actions(...buttons) {
    const row = document.createElement('div');
    row.className = 'access-actions';
    row.append(...buttons);
    return row;
  }

  function authForm(title, note, fields, actionLabel, run) {
    const form = document.createElement('form');
    form.className = 'access-form';
    form.innerHTML = fields;
    const submit = submitButton(actionLabel);
    const status = paragraph('');
    status.setAttribute('role', 'status');
    form.append(submit, status);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      status.textContent = 'Aguarde…';
      const active = () => form.isConnected && document.querySelector('#dialog').open;
      try {
        await run(new FormData(form), active);
      } catch (error) {
        status.textContent = error.status === 429
          ? 'Muitas tentativas. Aguarde antes de tentar novamente.'
          : 'Não foi possível concluir. Confira os dados e tente novamente.';
      } finally {
        submit.disabled = false;
        if (status.textContent === 'Aguarde…') status.textContent = '';
      }
    });
    open(title, paragraph(note), form, actions(button('Voltar para Entrar', () => showLogin())));
    dialogCleanup(form, () => {});
    form.querySelector('input').focus();
  }

  function showCode(email, type, onVerified) {
    authForm('Confirme o código', 'Informe o código enviado para seu e-mail. Se não receber, confira a caixa de spam.',
      '<label for="auth-code">Código</label><input id="auth-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" required>',
      'Confirmar', async (data, active) => {
        const session = await verifyEmailCode(email, data.get('code'), type);
        if (!session.access_token) throw new Error('Sessão ausente.');
        if (active()) onVerified(session);
      });
  }

  function showNewPassword(session) {
    authForm('Nova senha', 'Crie e confirme uma senha de pelo menos 12 caracteres.',
      '<label for="new-password">Nova senha</label><input type="password" name="password" id="new-password" minlength="12" required autocomplete="new-password"><label for="confirm-new-password">Confirme a senha</label><input type="password" name="confirm" id="confirm-new-password" minlength="12" required autocomplete="new-password">',
      'Salvar nova senha', async (data, active) => {
        if (data.get('password') !== data.get('confirm')) {
          const confirmation = document.querySelector('#confirm-new-password');
          confirmation.setCustomValidity('As senhas precisam ser iguais.');
          confirmation.addEventListener('input', () => confirmation.setCustomValidity(''), { once: true });
          confirmation.reportValidity();
          return;
        }
        await updatePassword(session.access_token, data.get('password'));
        if (active()) open('Senha atualizada', paragraph('Use sua nova senha para entrar.'), button('Entrar', () => showLogin()));
      });
  }

  function showRecovery() {
    if (residentAccountsEnabled) {
      authForm('Esqueci minha senha', 'Informe o e-mail da sua conta.',
        '<label for="recovery-email">E-mail</label><input id="recovery-email" name="email" type="email" required maxlength="254" autocomplete="username">',
        'Solicitar código', async (data, active) => {
          const email = data.get('email').trim();
          await sendRecoveryCode(email);
          if (active()) showCode(email, 'recovery', showNewPassword);
        });
      return;
    }
    const result = paragraph('');
    result.setAttribute('role', 'status');
    open('Esqueci minha senha', introduction(),
      paragraph('Na versão com contas reais, esta etapa vai orientar a recuperação de acesso.'),
      actions(button('Simular solicitação', () => {
        result.textContent = 'Solicitação simulada. Nenhuma mensagem foi enviada.';
      }), button('Voltar para Entrar', showLogin)), result);
  }

  function showSignup(resume) {
    const transcript = document.createElement('ol');
    transcript.className = 'signup-chat';
    transcript.setAttribute('aria-label', 'Etapas do cadastro');
    const steps = [
      { label: 'Qual é o seu nome?', field: 'Nome', reply: 'Nome informado.' },
      { label: 'Qual é o seu sobrenome?', field: 'Sobrenome', reply: 'Sobrenome informado.' },
      { label: 'Qual e-mail você usará para entrar?', field: 'E-mail', type: 'email', hint: 'Guarde este e-mail. Você vai usá-lo para entrar no portal.', reply: 'E-mail informado.' },
      { label: 'Qual é o seu celular com DDD?', field: 'Celular com DDD', type: 'tel', maskPhone: true, reply: 'Celular informado.' },
      { label: 'Crie uma senha com pelo menos 12 caracteres.', field: 'Senha', type: 'password', createPassword: true, hint: 'Guarde sua senha em um lugar seguro e não compartilhe com ninguém. Você vai usá-la para entrar no portal.', reply: 'Senha informada.' },
      { label: 'Digite a mesma senha para confirmar.', field: 'Confirme sua senha', type: 'password', confirmPassword: true, hint: 'As duas senhas precisam ser iguais. Se precisar, volte e altere sua senha.', reply: 'Senha confirmada.' }
    ];
    const form = document.createElement('form');
    form.className = 'access-form';
    let stepIndex = 0;
    let password = '';
    const fields = new Map();
    dialogCleanup(form, () => { password = ''; fields.clear(); });

    function bubble(text, reply = false) {
      const item = document.createElement('li');
      item.textContent = text;
      if (reply) item.className = 'signup-reply';
      transcript.append(item);
      transcript.scrollTop = transcript.scrollHeight;
      return item;
    }

    function next() {
      form.replaceChildren();
      const step = steps[stepIndex];
      if (!step) {
        if (!residentAccountsEnabled) password = '';
        bubble(residentAccountsEnabled
          ? 'Antes de criar a conta, leia os termos e o aviso de privacidade.'
          : 'Para terminar, confirme que você concorda com os termos de uso.');
        const details = document.createElement('details');
        details.innerHTML = residentAccountsEnabled
          ? '<summary>Termos e privacidade</summary><p>Leia os <a href="/termos/" target="_blank" rel="noopener">Termos de uso</a> e o <a href="/privacidade/" target="_blank" rel="noopener">Aviso de privacidade</a>. Os documentos abrem em outra aba.</p>'
          : '<summary>Ler os termos de uso</summary><p>Os termos definitivos serão disponibilizados antes da abertura do cadastro. Preencher este formulário ainda não cria uma conta.</p>';
        const label = document.createElement('label');
        const consent = document.createElement('input');
        consent.type = 'checkbox';
        consent.required = true;
        label.className = 'access-consent';
        label.append(consent, residentAccountsEnabled
          ? 'Aceito os Termos de uso e li o Aviso de privacidade.'
          : 'Concordo com os termos de uso.');
        form.append(details, label, submitButton('Concluir'));
        consent.focus();
        form.onsubmit = async (event) => {
          event.preventDefault();
          if (residentAccountsEnabled) {
            const submit = form.querySelector('[type=submit]');
            if (submit.disabled) return;
            submit.disabled = true;
            const status = paragraph('Solicitando o código…');
            status.setAttribute('role', 'status');
            form.append(status);
            try {
              const email = fields.get('E-mail');
              const result = await registerAccount(email, password, {
                full_name: fields.get('Nome') + ' ' + fields.get('Sobrenome'),
                phone: fields.get('Celular com DDD')
              });
              if (result.access_token) throw new Error('Confirmação de e-mail desativada.');
              if (form.isConnected && document.querySelector('#dialog').open) {
                showCode(email, 'email', (session) => enterPilot(session, resume));
              }
            } catch (error) {
              status.textContent = error.status === 429
                ? 'Muitas tentativas. Aguarde antes de tentar novamente.'
                : 'Não foi possível enviar o código. Tente novamente.';
              submit.disabled = false;
              status.previousElementSibling?.focus();
              submit.addEventListener('click', () => status.remove(), { once: true });
            }
            return;
          }
          bubble('Concordei com os termos de uso.', true);
          bubble('Etapas concluídas. A criação de contas ainda não está disponível.');
          form.replaceChildren(button('Voltar para Entrar', showLogin));
          form.querySelector('button').focus();
        };
        return;
      }
      const prompt = bubble(step.label);
      const input = document.createElement('input');
      input.id = 'signup-field';
      input.type = step.type ?? 'text';
      input.required = true;
      input.autocomplete = 'off';
      input.maxLength = step.type === 'email' ? 254 : 160;
      if (step.maskPhone) {
        input.inputMode = 'numeric';
        input.placeholder = '(00) 90000-0000';
        input.addEventListener('input', () => {
          const position = input.selectionStart ?? input.value.length;
          const digitsBefore = input.value.slice(0, position).replace(/\D/g, '').length;
          const digits = input.value.replace(/\D/g, '').slice(0, 11);
          const formatted = digits.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
          if (formatted === input.value) return;
          input.value = formatted;
          let caret = 0;
          let seen = 0;
          while (caret < formatted.length && seen < digitsBefore) {
            if (/\d/.test(formatted[caret])) seen += 1;
            caret += 1;
          }
          input.setSelectionRange(caret, caret);
        });
      }
      const label = document.createElement('label');
      label.htmlFor = input.id;
      label.textContent = step.field;
      const error = paragraph('');
      error.setAttribute('role', 'status');
      form.append(label);
      if (step.hint) {
        const hint = paragraph(step.hint);
        hint.id = 'signup-hint';
        input.setAttribute('aria-describedby', hint.id);
        form.append(hint);
      }
      form.append(input);
      if (step.createPassword) form.append(button('Sugerir senha segura', () => {
        const bytes = crypto.getRandomValues(new Uint8Array(18));
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
        input.value = Array.from(bytes, (byte) => alphabet[byte & 63]).join('');
        input.type = 'text';
        input.focus();
        input.select();
      }));
      const ok = submitButton('OK');
      if (step.confirmPassword) {
        form.append(actions(button('Voltar', () => {
          password = '';
          const passwordReply = prompt.previousElementSibling;
          passwordReply.previousElementSibling.remove();
          passwordReply.remove();
          prompt.remove();
          stepIndex -= 1;
          next();
        }), ok));
      } else {
        form.append(ok);
      }
      form.append(error);
      input.focus();
      form.onsubmit = (event) => {
        event.preventDefault();
        const value = input.value;
        if (!value.trim()) { error.textContent = 'Preencha o campo para continuar.'; return; }
        if (step.maskPhone && value.replace(/\D/g, '').length !== 11) {
          error.textContent = 'Informe o celular com DDD e 11 dígitos.';
          return;
        }
        if (step.createPassword && value.length < 12) { error.textContent = 'Use pelo menos 12 caracteres.'; return; }
        if (step.confirmPassword && value !== password) { error.textContent = 'As duas senhas precisam ser iguais. Tente novamente ou clique em Voltar para alterar sua senha.'; return; }
        if (step.createPassword) password = value;
        if (residentAccountsEnabled && !step.type?.includes('password')) fields.set(step.field, value.trim());
        input.value = '';
        bubble(step.reply, true);
        stepIndex += 1;
        next();
      };
    }
    const note = residentAccountsEnabled
      ? paragraph('Você vai confirmar seu e-mail para concluir o cadastro.')
      : introduction();
    open('Criar conta', note, transcript, form);
    next();
  }

  function submitButton(label) {
    const element = document.createElement('button');
    element.type = 'submit';
    element.className = 'action';
    element.textContent = label;
    return element;
  }

  function dialogCleanup(form, cleanup) {
    const parent = document.querySelector('#dialog-body');
    const dialog = document.querySelector('#dialog');
    const observer = new MutationObserver(() => {
      if (!parent.contains(form)) dispose();
    });
    function dispose() {
      cleanup();
      form.reset();
      observer.disconnect();
      dialog.removeEventListener('close', dispose);
    }
    observer.observe(parent, { childList: true });
    dialog.addEventListener('close', dispose);
  }

  return { showLogin, button };
}
