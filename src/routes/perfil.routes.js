const express = require('express');
const path = require('path');
const multer = require('multer');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function storageFor(tipo) {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, path.join(__dirname, '..', '..', 'public', 'uploads', tipo === 'empresa' ? 'empresas' : 'freelancers'));
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${req.session.user.id}-${Date.now()}${ext}`);
    }
  });
}

function imageFileFilter(req, file, cb) {
  const permitido = ['.png', '.jpg', '.jpeg', '.webp'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (!permitido.includes(ext)) return cb(new Error('Formato de imagem não suportado.'));
  cb(null, true);
}

const uploadFreelancerFoto = multer({
  storage: storageFor('freelancer'),
  fileFilter: imageFileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
}).single('foto');

const uploadEmpresaFotos = multer({
  storage: storageFor('empresa'),
  fileFilter: imageFileFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 }
}).array('fotos', 5);

router.get('/perfil/editar', requireAuth, (req, res) => {
  const { id, tipo } = req.session.user;
  if (tipo === 'freelancer') {
    const perfil = db.prepare('SELECT * FROM freelancer_perfis WHERE user_id = ?').get(id);
    return res.render('perfil-editar-freelancer', { perfil, erro: null });
  }
  const perfil = db.prepare('SELECT * FROM empresa_perfis WHERE user_id = ?').get(id);
  const fotos = db.prepare('SELECT * FROM empresa_fotos WHERE empresa_perfil_id = ?').all(perfil.id);
  res.render('perfil-editar-empresa', { perfil, fotos, erro: null });
});

router.post('/perfil/editar/freelancer', requireAuth, (req, res) => {
  if (req.session.user.tipo !== 'freelancer') return res.redirect('/');
  uploadFreelancerFoto(req, res, (err) => {
    if (err) {
      const perfil = db.prepare('SELECT * FROM freelancer_perfis WHERE user_id = ?').get(req.session.user.id);
      return res.status(400).render('perfil-editar-freelancer', { perfil, erro: err.message });
    }
    const { area, descricao, habilidades, experiencias, carga_horaria, cidade, contato, instagram, linkedin } = req.body;
    const foto = req.file ? `/uploads/freelancers/${req.file.filename}` : null;

    db.prepare(`
      UPDATE freelancer_perfis SET
        area = ?, descricao = ?, habilidades = ?, experiencias = ?, carga_horaria = ?,
        cidade = ?, contato = ?, instagram = ?, linkedin = ?
        ${foto ? ', foto = ?' : ''}
      WHERE user_id = ?
    `).run(
      ...(foto
        ? [area, descricao, habilidades, experiencias, carga_horaria, cidade, contato, instagram, linkedin, foto, req.session.user.id]
        : [area, descricao, habilidades, experiencias, carga_horaria, cidade, contato, instagram, linkedin, req.session.user.id])
    );

    req.session.flashSuccess = 'Perfil atualizado com sucesso.';
    res.redirect('/perfil/editar');
  });
});

router.post('/perfil/editar/empresa', requireAuth, (req, res) => {
  if (req.session.user.tipo !== 'empresa') return res.redirect('/');
  uploadEmpresaFotos(req, res, (err) => {
    const perfilAtual = db.prepare('SELECT * FROM empresa_perfis WHERE user_id = ?').get(req.session.user.id);
    if (err) {
      const fotos = db.prepare('SELECT * FROM empresa_fotos WHERE empresa_perfil_id = ?').all(perfilAtual.id);
      return res.status(400).render('perfil-editar-empresa', { perfil: perfilAtual, fotos, erro: err.message });
    }
    const { cargo, descricao, habilidades_busca, cidade, contato, instagram, linkedin } = req.body;

    db.prepare(`
      UPDATE empresa_perfis SET
        cargo = ?, descricao = ?, habilidades_busca = ?, cidade = ?, contato = ?, instagram = ?, linkedin = ?
      WHERE user_id = ?
    `).run(cargo, descricao, habilidades_busca, cidade, contato, instagram, linkedin, req.session.user.id);

    if (req.files && req.files.length) {
      const inserir = db.prepare('INSERT INTO empresa_fotos (empresa_perfil_id, arquivo) VALUES (?, ?)');
      const transacao = db.transaction((arquivos) => {
        for (const f of arquivos) inserir.run(perfilAtual.id, `/uploads/empresas/${f.filename}`);
      });
      transacao(req.files);
    }

    req.session.flashSuccess = 'Perfil atualizado com sucesso.';
    res.redirect('/perfil/editar');
  });
});

router.post('/perfil/foto/remover/:fotoId', requireAuth, (req, res) => {
  if (req.session.user.tipo !== 'empresa') return res.redirect('/');
  const perfil = db.prepare('SELECT * FROM empresa_perfis WHERE user_id = ?').get(req.session.user.id);
  db.prepare('DELETE FROM empresa_fotos WHERE id = ? AND empresa_perfil_id = ?').run(req.params.fotoId, perfil.id);
  res.redirect('/perfil/editar');
});

// Ativa/inativa a vaga (empresa) ou a disponibilidade (freelancer)
router.post('/perfil/status', requireAuth, (req, res) => {
  const { id, tipo } = req.session.user;
  if (tipo === 'freelancer') {
    const atual = db.prepare('SELECT ativo FROM freelancer_perfis WHERE user_id = ?').get(id);
    db.prepare('UPDATE freelancer_perfis SET ativo = ? WHERE user_id = ?').run(atual.ativo ? 0 : 1, id);
  } else {
    const atual = db.prepare('SELECT ativo FROM empresa_perfis WHERE user_id = ?').get(id);
    db.prepare('UPDATE empresa_perfis SET ativo = ? WHERE user_id = ?').run(atual.ativo ? 0 : 1, id);
  }
  res.redirect(req.get('Referer') || '/');
});

module.exports = router;
