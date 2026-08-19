const express = require('express');
const db = require('../db');
const { requireTipo, requireAuth } = require('../middleware/auth');

const router = express.Router();

// Lista apenas empresas com vaga ATIVA — visível para freelancers logados
router.get('/empresas', requireTipo('freelancer'), (req, res) => {
  const freelancer = db.prepare('SELECT * FROM freelancer_perfis WHERE user_id = ?').get(req.session.user.id);
  const q = (req.query.q || '').trim().toLowerCase();

  let empresas = db.prepare('SELECT * FROM empresa_perfis WHERE ativo = 1 ORDER BY id DESC').all();
  if (q) {
    empresas = empresas.filter(e =>
      [e.nome, e.setor, e.cargo, e.descricao, e.habilidades_busca, e.cidade].join(' ').toLowerCase().includes(q)
    );
  }

  const interesses = db.prepare('SELECT * FROM interesses WHERE freelancer_perfil_id = ?').all(freelancer.id);
  const statusPorEmpresa = {};
  interesses.forEach(i => { statusPorEmpresa[i.empresa_perfil_id] = i.status; });

  res.render('empresas-lista', { empresas, statusPorEmpresa, q: req.query.q || '' });
});

router.get('/empresas/:id', requireAuth, (req, res) => {
  const empresa = db.prepare('SELECT * FROM empresa_perfis WHERE id = ?').get(req.params.id);
  if (!empresa) return res.status(404).render('404');

  const fotos = db.prepare('SELECT * FROM empresa_fotos WHERE empresa_perfil_id = ?').all(empresa.id);

  let statusInteresse = null;
  let freelancerPerfil = null;
  if (req.session.user.tipo === 'freelancer') {
    freelancerPerfil = db.prepare('SELECT * FROM freelancer_perfis WHERE user_id = ?').get(req.session.user.id);
    const interesse = db.prepare('SELECT * FROM interesses WHERE freelancer_perfil_id = ? AND empresa_perfil_id = ?')
      .get(freelancerPerfil.id, empresa.id);
    statusInteresse = interesse ? interesse.status : null;
  }

  const podeVerContato = req.session.user.tipo === 'empresa'
    ? req.session.user.id === empresa.user_id
    : statusInteresse === 'aceito';

  res.render('empresa-perfil', { empresa, fotos, statusInteresse, podeVerContato });
});

module.exports = router;
