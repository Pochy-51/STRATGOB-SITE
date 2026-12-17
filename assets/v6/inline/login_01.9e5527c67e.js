/* V6.1 · ARQ-07: extraído de login (bloque inline) */

(function () {
  'use strict';

  /* : aquí ya no hay credenciales. La clave se verifica en el servidor
     contra la base de datos con PBKDF2. */
  var CLAVE_SESION = 'gestion_sesion';
  var CLAVE_RECORDAR = 'gestion_recordar_usuario';

  /* Destino posterior al login (por defecto el portal de menus). */
  var DESTINO = 'inicio.html';
  try {
    var nxt = new URLSearchParams(location.search).get('next');
    if (nxt && /^[a-zA-Z0-9_.\/-]+$/.test(nxt) && !/^https?:/i.test(nxt)) DESTINO = nxt;
  } catch (e) {}

  var form = document.getElementById('loginForm');
  var inpUsuario = document.getElementById('usuario');
  var inpClave = document.getElementById('clave');
  var msg = document.getElementById('msg');
  var btn = document.getElementById('btnEntrar');
  var auth = document.getElementById('auth');

  /* La pagina de inicio SIEMPRE se muestra: no se salta al portal aunque
     exista una sesion previa guardada. Solo se rellena el usuario recordado,
     para que el usuario decida explicitamente cuando entrar. */
  try {
    /* Se limpia cualquier sesion anterior: el arranque siempre pide login. */
    localStorage.removeItem(CLAVE_SESION);
    sessionStorage.removeItem(CLAVE_SESION);

    /* Si llega ?salir=1 se descarta tambien el usuario recordado. */
    var qsLogout = new URLSearchParams(location.search);
    if (qsLogout.get('salir') === '1') {
      localStorage.removeItem(CLAVE_RECORDAR);
    }

    var guardado = localStorage.getItem(CLAVE_RECORDAR);
    if (guardado) {
      inpUsuario.value = guardado;
      document.getElementById('recordar').checked = true;
      inpClave.focus();
    } else {
      inpUsuario.focus();
    }
  } catch (e) { /* localStorage no disponible */ }

  function mostrar(tipo, texto) {
    msg.className = 'msg show ' + tipo;
    msg.textContent = texto;
  }
  function limpiar() {
    msg.className = 'msg';
    msg.textContent = '';
    inpUsuario.classList.remove('error');
    inpClave.classList.remove('error');
  }
  function fallo(texto) {
    mostrar('err', texto);
    auth.classList.add('shake');
    setTimeout(function () { auth.classList.remove('shake'); }, 340);
    inpClave.value = '';
    inpClave.classList.add('error');
    inpClave.focus();
  }

  /* Mostrar / ocultar contraseña */
  document.getElementById('togglePass').addEventListener('click', function () {
    var esPass = inpClave.type === 'password';
    inpClave.type = esPass ? 'text' : 'password';
    this.textContent = esPass ? '🙈' : '👁';
    this.setAttribute('aria-label', esPass ? 'Ocultar contraseña' : 'Mostrar contraseña');
    inpClave.focus();
  });

  /* Enter en el usuario pasa a la contraseña */
  inpUsuario.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); inpClave.focus(); }
  });

  document.getElementById('ayuda').addEventListener('click', function (ev) {
    ev.preventDefault();
    mostrar('warn', 'Use su usuario institucional. En el piloto, el administrador de la oficina le entrega la clave inicial.');
  });

  /* Abre el portal y guarda la sesión local. */
  function abrirPortal(d, usuario) {
    try {
      var sesion = {
        usuario: d.usuario,
        nombre: d.usuario,
        perfiles: d.perfiles || [],
        organizacion: d.organizacion || '',
        inicio: new Date().toISOString()
      };
      sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
      localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
      if (document.getElementById('recordar').checked) {
        localStorage.setItem(CLAVE_RECORDAR, usuario);
      } else {
        localStorage.removeItem(CLAVE_RECORDAR);
      }
    } catch (e) { /* almacenamiento no disponible: se navega igual */ }

    mostrar('ok', 'Credenciales válidas. Abriendo el portal…');
    btn.textContent = 'Acceso concedido ✓';
    setTimeout(function () { window.location.assign('/inicio.html'); }, 520);
  }

  /* Segundo factor: solo aparece si el usuario tiene MFA activo. */
  function pedirSegundoFactor(token, usuario) {
    btn.disabled = true;
    btn.textContent = 'Verificación en dos pasos';
    var caja = document.getElementById('mfaCaja');
    if (!caja) {
      caja = document.createElement('div');
      caja.id = 'mfaCaja';
      caja.className = 'msg';
      caja.setAttribute('role', 'group');
      caja.setAttribute('aria-label', 'Verificación en dos pasos');
      caja.innerHTML =
        '<label for="mfaCodigo" style="display:block;margin:8px 0 4px;font-weight:600">' +
        'Código del autenticador</label>' +
        '<input id="mfaCodigo" type="text" inputmode="numeric" autocomplete="one-time-code" ' +
        'maxlength="8" placeholder="000000" style="width:100%;padding:10px;border-radius:8px;' +
        'border:1px solid #cbd5e1;font-size:16px;letter-spacing:2px;text-align:center">' +
        '<button type="button" id="mfaVerificar" class="btn" style="margin-top:8px">Verificar</button>';
      form.appendChild(caja);
    }
    caja.style.display = 'block';
    var codigo = document.getElementById('mfaCodigo');
    codigo.value = '';
    codigo.focus();
    mostrar('', 'Ingrese el código de seis dígitos de su aplicación de autenticación.');
    document.getElementById('mfaVerificar').onclick = function () {
      var valor = (codigo.value || '').trim().replace(/\s+/g, '');
      if (!valor) { mostrar('err', 'Indique el código de verificación.'); return; }
      fetch('api/auth/mfa/verificar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ mfa_token: token, codigo: valor })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          return { estado: r.status, datos: d };
        });
      }).then(function (res) {
        var d = res.datos || {};
        if (res.estado !== 200 || !d.ok) {
          mostrar('err', d.mensaje || 'Código incorrecto. Intente de nuevo.');
          codigo.value = '';
          codigo.focus();
          return;
        }
        abrirPortal(d, usuario);
      }).catch(function () {
        mostrar('err', 'No se pudo verificar el código. Intente nuevamente.');
      });
    };
    codigo.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); document.getElementById('mfaVerificar').click(); }
    });
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    limpiar();

    var usuario = (inpUsuario.value || '').trim();
    var clave = inpClave.value || '';

    if (!usuario) {
      inpUsuario.classList.add('error');
      mostrar('err', 'Debe indicar el usuario.');
      inpUsuario.focus();
      return;
    }
    if (!clave) {
      inpClave.classList.add('error');
      mostrar('err', 'Debe indicar la contraseña.');
      inpClave.focus();
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Validando…';

    /* : la clave se verifica en el servidor contra la base (PBKDF2).
       El navegador ya no conoce ninguna credencial. */
    fetch('api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ usuario: usuario.toUpperCase(), clave: clave })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return { estado: r.status, datos: d };
      });
    }).then(function (res) {
      var d = res.datos || {};
      if (res.estado === 200 && d.mfa_requerido && d.mfa_token) {
        pedirSegundoFactor(d.mfa_token, usuario);
        return;
      }
      if (res.estado !== 200 || !d.ok) {
        btn.disabled = false;
        btn.textContent = 'Entrar al portal';
        fallo(d.mensaje || 'Credenciales inválidas.');
        return;
      }
      abrirPortal(d, usuario);
    }).catch(function () {
      btn.disabled = false;
      btn.textContent = 'Entrar al portal';
      fallo('No se pudo contactar al servidor. Intente nuevamente.');
    });
  });
})();
