function requireAuth(req, res, next) {
  if (!req.session.user) {
    req.session.flashError = 'Você precisa entrar na sua conta para acessar essa página.';
    return res.redirect('/login');
  }
  next();
}

function requireTipo(tipo) {
  return (req, res, next) => {
    if (!req.session.user) {
      return res.redirect('/login');
    }
    if (req.session.user.tipo !== tipo) {
      req.session.flashError = 'Essa página não está disponível para o seu tipo de conta.';
      return res.redirect('/');
    }
    next();
  };
}

function redirectIfAuth(req, res, next) {
  if (req.session.user) {
    return res.redirect('/');
  }
  next();
}

module.exports = { requireAuth, requireTipo, redirectIfAuth };
