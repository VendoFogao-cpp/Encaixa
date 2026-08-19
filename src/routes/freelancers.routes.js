const express = require('express');
const db = require('../db');
const { requireTipo, requireAuth } = require('../middleware/auth');

const router = express.Router();

// Lista apenas freelancers ATIVOS (disponíveis) — visível para empresas logadas
router.get('/freelancers', requireTipo('empresa'), (req, res) => {
  const empresa = db.prepare('SELECT * FROM empresa_perfis WHERE user_id = ?').get(req.session.user.id);
  const q = (req.query.q || '').trim().toLowerCase();

  let freelancers = db.prepare('SELECT * FROM freelancer_perfis WHERE ativo = 1 ORDER BY id DESC').all();
  if (q) {
    freelancers = freelancers.filter(f =>
      [f.nome, f.area, f.descricao, f.habilidades, f.cidade].join(' ').toLowerCase().includes(q)
    );
  }

  const interesses = db.prepare('SELECT * FROM interesses WHERE empresa_perfil_id = ?').all(empresa.id);
  const statusPorFreelancer = {};
  interesses.forEach(i => { statusPorFreelancer[i.freelancer_perfil_id] = i.status; });

  res.render('freelancers-lista', { freelancers, statusPorFreelancer, empresa, q: req.query.q || '' });
});

router.get('/freelancers/:id', requireAuth, (req, res) => {
  const freelancer = db.prepare('SELECT * FROM freelancer_perfis WHERE id = ?').get(req.params.id);
  if (!freelancer) return res.status(404).render('404');

  let statusInteresse = null;
  if (req.session.user.tipo === 'empresa') {
    const empresa = db.prepare('SELECT * FROM empresa_perfis WHERE user_id = ?').get(req.session.user.id);
    const interesse = db.prepare('SELECT * FROM interesses WHERE freelancer_perfil_id = ? AND empresa_perfil_id = ?')
      .get(freelancer.id, empresa.id);
    statusInteresse = interesse ? interesse.status : null;
  }

  const podeVerContato = req.session.user.tipo === 'freelancer'
    ? req.session.user.id === freelancer.user_id
    : statusInteresse === 'aceito';

  res.render('freelancer-perfil', { freelancer, statusInteresse, podeVerContato });
});

module.exports = router;
