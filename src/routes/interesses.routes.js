const express = require('express');
const db = require('../db');
const { requireTipo } = require('../middleware/auth');

const router = express.Router();

// Freelancer demonstra interesse em uma empresa (vaga)
router.post('/interesses', requireTipo('freelancer'), (req, res) => {
  const freelancer = db.prepare('SELECT * FROM freelancer_perfis WHERE user_id = ?').get(req.session.user.id);
  const empresaId = parseInt(req.body.empresa_id, 10);
  const empresa = db.prepare('SELECT * FROM empresa_perfis WHERE id = ?').get(empresaId);
  if (!empresa) return res.status(404).render('404');

  const agora = Date.now();
  const existente = db.prepare('SELECT * FROM interesses WHERE freelancer_perfil_id = ? AND empresa_perfil_id = ?')
    .get(freelancer.id, empresaId);

  if (!existente) {
    db.prepare(`
      INSERT INTO interesses (freelancer_perfil_id, empresa_perfil_id, status, criado_em, atualizado_em)
      VALUES (?, ?, 'pendente', ?, ?)
    `).run(freelancer.id, empresaId, agora, agora);
    req.session.flashSuccess = 'Interesse enviado! Você será avisado(a) se a empresa aceitar.';
  }

  res.redirect(req.get('Referer') || '/empresas');
});

// Meus interesses enviados (freelancer)
router.get('/meus-interesses', requireTipo('freelancer'), (req, res) => {
  const freelancer = db.prepare('SELECT * FROM freelancer_perfis WHERE user_id = ?').get(req.session.user.id);
  const interesses = db.prepare(`
    SELECT i.*, e.nome AS empresa_nome, e.cargo, e.cidade, e.ativo AS empresa_ativa
    FROM interesses i
    JOIN empresa_perfis e ON e.id = i.empresa_perfil_id
    WHERE i.freelancer_perfil_id = ?
    ORDER BY i.criado_em DESC
  `).all(freelancer.id);
  res.render('meus-interesses', { interesses });
});

// Interesses recebidos (empresa) — aceitar/recusar
router.get('/interesses-recebidos', requireTipo('empresa'), (req, res) => {
  const empresa = db.prepare('SELECT * FROM empresa_perfis WHERE user_id = ?').get(req.session.user.id);
  const interesses = db.prepare(`
    SELECT i.*, f.nome AS freelancer_nome, f.area, f.foto, f.cidade, f.ativo AS freelancer_ativo
    FROM interesses i
    JOIN freelancer_perfis f ON f.id = i.freelancer_perfil_id
    WHERE i.empresa_perfil_id = ?
    ORDER BY i.criado_em DESC
  `).all(empresa.id);
  res.render('interesses-recebidos', { interesses });
});

router.post('/interesses/:id/aceitar', requireTipo('empresa'), (req, res) => {
  atualizarStatus(req, res, 'aceito');
});

router.post('/interesses/:id/recusar', requireTipo('empresa'), (req, res) => {
  atualizarStatus(req, res, 'recusado');
});

function atualizarStatus(req, res, status) {
  const empresa = db.prepare('SELECT * FROM empresa_perfis WHERE user_id = ?').get(req.session.user.id);
  const interesse = db.prepare('SELECT * FROM interesses WHERE id = ?').get(req.params.id);
  if (!interesse || interesse.empresa_perfil_id !== empresa.id) return res.status(404).render('404');

  db.prepare('UPDATE interesses SET status = ?, atualizado_em = ? WHERE id = ?').run(status, Date.now(), interesse.id);
  req.session.flashSuccess = status === 'aceito' ? 'Interesse aceito! O contato já está liberado para os dois lados.' : 'Interesse recusado.';
  res.redirect('/interesses-recebidos');
}

module.exports = router;
