const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { redirectIfAuth } = require('../middleware/auth');
const { cpfValido, limparCpf } = require('../utils/cpf');

const router = express.Router();

router.get('/cadastro', redirectIfAuth, (req, res) => {
  res.render('cadastro', { tipoInicial: req.query.tipo === 'empresa' ? 'empresa' : 'freelancer', erro: null, valores: {} });
});

router.post('/cadastro', redirectIfAuth, (req, res) => {
  const body = req.body;
  const { tipo, email, senha } = body;

  const erro = validarCadastro(body);
  if (erro) {
    return res.status(400).render('cadastro', { tipoInicial: tipo || 'freelancer', erro, valores: body });
  }

  const emailNormalizado = email.toLowerCase().trim();
  const cpfLimpo = limparCpf(body.cpf);

  const emailExiste = db.prepare('SELECT id FROM users WHERE email = ?').get(emailNormalizado);
  if (emailExiste) {
    return res.status(400).render('cadastro', { tipoInicial: tipo || 'freelancer', erro: 'Já existe uma conta com esse e-mail.', valores: body });
  }
  const cpfExiste = db.prepare('SELECT id FROM users WHERE cpf = ?').get(cpfLimpo);
  if (cpfExiste) {
    return res.status(400).render('cadastro', { tipoInicial: tipo || 'freelancer', erro: 'Já existe uma conta cadastrada com esse CPF.', valores: body });
  }

  const senhaHash = bcrypt.hashSync(senha, 10);
  const agora = Date.now();
  const nomeCompleto = `${body.nome.trim()} ${body.sobrenome.trim()}`.trim();

  const criarUsuario = db.transaction(() => {
    const infoUser = db.prepare(`
      INSERT INTO users (email, senha_hash, tipo, nome, sobrenome, cpf, idade, endereco, numero, lgpd_aceito, lgpd_aceito_em, criado_em)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).run(
      emailNormalizado, senhaHash, tipo,
      body.nome.trim(), body.sobrenome.trim(), cpfLimpo, parseInt(body.idade, 10),
      body.endereco.trim(), body.numero.trim(),
      agora, agora
    );

    const userId = infoUser.lastInsertRowid;

    if (tipo === 'freelancer') {
      db.prepare(`
        INSERT INTO freelancer_perfis
          (user_id, nome, area, descricao, habilidades, experiencias, carga_horaria, cidade, contato, instagram, linkedin, ativo)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `).run(
        userId, nomeCompleto, body.area.trim(), (body.descricao || '').trim(),
        (body.habilidades || '').trim(), (body.experiencias || '').trim(), (body.carga_horaria || '').trim(),
        (body.cidade || '').trim(), body.contato.trim(), (body.instagram || '').trim(), (body.linkedin || '').trim()
      );
    } else {
      db.prepare(`
        INSERT INTO empresa_perfis
          (user_id, nome, setor, cargo, descricao, habilidades_busca, cidade, contato, instagram, linkedin, ativo)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `).run(
        userId, body.nome_empresa.trim(), body.setor.trim(), (body.cargo || '').trim(), (body.descricao || '').trim(),
        (body.habilidades || '').trim(), (body.cidade || '').trim(), body.contato.trim(),
        (body.instagram || '').trim(), (body.linkedin || '').trim()
      );
    }

    return userId;
  });

  try {
    const userId = criarUsuario();
    req.session.user = { id: userId, email: emailNormalizado, tipo };
    req.session.flashSuccess = 'Cadastro feito com sucesso! Bem-vindo(a) ao Encaixa.';
    res.redirect('/');
  } catch (e) {
    console.error(e);
    res.status(500).render('cadastro', { tipoInicial: tipo || 'freelancer', erro: 'Erro ao criar cadastro. Tente novamente.', valores: body });
  }
});

router.get('/login', redirectIfAuth, (req, res) => {
  res.render('login', { erro: null, emailValor: '' });
});

router.post('/login', redirectIfAuth, (req, res) => {
  const { email, senha } = req.body;
  if (!email || !senha) {
    return res.status(400).render('login', { erro: 'Preencha e-mail e senha.', emailValor: email || '' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
  if (!user || !bcrypt.compareSync(senha, user.senha_hash)) {
    return res.status(400).render('login', { erro: 'E-mail ou senha incorretos.', emailValor: email });
  }

  req.session.user = { id: user.id, email: user.email, tipo: user.tipo };
  res.redirect('/');
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

function validarCadastro(body) {
  const { tipo, email, confirmar_email, senha, confirmarSenha, nome, sobrenome, endereco, numero, cpf, idade, nome_empresa, area, setor, contato, lgpd } = body;

  if (!['freelancer', 'empresa'].includes(tipo)) return 'Selecione se você é freelancer ou empresa.';

  // Dados pessoais (KYC)
  if (!nome || !nome.trim()) return 'Informe seu nome.';
  if (!sobrenome || !sobrenome.trim()) return 'Informe seu sobrenome.';
  if (!endereco || !endereco.trim()) return 'Informe seu endereço.';
  if (!numero || !numero.trim()) return 'Informe o número do endereço.';
  if (!cpf || !cpfValido(cpf)) return 'Informe um CPF válido.';
  const idadeNum = parseInt(idade, 10);
  if (!idade || Number.isNaN(idadeNum) || idadeNum < 18 || idadeNum > 120) return 'Você precisa ter pelo menos 18 anos para se cadastrar.';

  // Conta
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) return 'Informe um e-mail válido.';
  if (email.toLowerCase().trim() !== (confirmar_email || '').toLowerCase().trim()) return 'Os e-mails informados não coincidem.';
  if (!senha || senha.length < 6) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (senha !== confirmarSenha) return 'As senhas não coincidem.';

  // Específico do tipo
  if (tipo === 'freelancer' && (!area || !area.trim())) return 'Informe sua área de atuação.';
  if (tipo === 'empresa' && (!nome_empresa || !nome_empresa.trim())) return 'Informe o nome da empresa.';
  if (tipo === 'empresa' && (!setor || !setor.trim())) return 'Informe o setor da empresa.';
  if (!contato || !contato.trim()) return 'Informe um contato.';

  // LGPD
  if (!lgpd) return 'É preciso aceitar os termos da LGPD para se cadastrar.';

  return null;
}

module.exports = router;
