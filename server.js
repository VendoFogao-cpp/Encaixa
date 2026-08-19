require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');

const db = require('./src/db');
const authRoutes = require('./src/routes/auth.routes');
const perfilRoutes = require('./src/routes/perfil.routes');
const empresasRoutes = require('./src/routes/empresas.routes');
const freelancersRoutes = require('./src/routes/freelancers.routes');
const interessesRoutes = require('./src/routes/interesses.routes');
const { requireAuth } = require('./src/middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'segredo-de-desenvolvimento-troque-em-producao',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    maxAge: 1000 * 60 * 60 * 24 * 7 // 7 dias
  }
}));

// Disponibiliza usuário logado, status de atividade e mensagens flash para todas as views
app.use((req, res, next) => {
  res.locals.usuario = req.session.user || null;
  res.locals.flashSuccess = req.session.flashSuccess || null;
  res.locals.flashError = req.session.flashError || null;
  delete req.session.flashSuccess;
  delete req.session.flashError;

  res.locals.statusAtivo = undefined;
  if (req.session.user) {
    if (req.session.user.tipo === 'freelancer') {
      const p = db.prepare('SELECT ativo FROM freelancer_perfis WHERE user_id = ?').get(req.session.user.id);
      if (p) res.locals.statusAtivo = !!p.ativo;
    } else {
      const p = db.prepare('SELECT ativo FROM empresa_perfis WHERE user_id = ?').get(req.session.user.id);
      if (p) res.locals.statusAtivo = !!p.ativo;
    }
  }
  next();
});

app.use(authRoutes);
app.use(perfilRoutes);
app.use(empresasRoutes);
app.use(freelancersRoutes);
app.use(interessesRoutes);

app.get('/', requireAuth, (req, res) => {
  if (req.session.user.tipo === 'freelancer') return res.redirect('/empresas');
  return res.redirect('/freelancers');
});

app.use((req, res) => {
  res.status(404).render('404');
});

app.listen(PORT, () => {
  console.log(`Encaixa rodando em http://localhost:${PORT}`);
});
