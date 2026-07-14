/**
 * Module dependencies.
 */

// mongoose setup
require('./mongoose-db');
require('./typeorm-db')

var st = require('st');
var crypto = require('crypto');
var express = require('express');
var http = require('http');
var path = require('path');
var ejsEngine = require('ejs-locals');
var bodyParser = require('body-parser');
var session = require('express-session')
var methodOverride = require('method-override');
var logger = require('morgan');
var errorHandler = require('errorhandler');
var optional = require('optional');
var marked = require('marked');
var fileUpload = require('express-fileupload');
var dust = require('dustjs-linkedin');
var dustHelpers = require('dustjs-helpers');
var cons = require('consolidate');
const hbs = require('hbs')

var app = express();
var routes = require('./routes');
var routesUsers = require('./routes/users.js')

// all environments
app.set('port', process.env.PORT || 3001);
app.engine('ejs', ejsEngine);
app.engine('dust', cons.dust);
app.engine('hbs', hbs.__express);
cons.dust.helpers = dustHelpers;
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
app.use(logger('dev'));
app.use(methodOverride());

// Trust the first proxy in production so that req.secure and secure cookies
// work correctly when running behind a TLS-terminating reverse proxy/ingress.
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Load session secret(s) from environment. Support comma-separated list for rolling rotation.
// Never hardcode session secrets. If not provided, generate a strong random secret at startup
// (note: this will invalidate existing sessions on restart).
var sessionSecret;
if (process.env.SESSION_SECRET) {
  var parts = process.env.SESSION_SECRET.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  sessionSecret = parts.length > 1 ? parts : parts[0];
} else {
  console.warn('Warning: SESSION_SECRET environment variable is not set. Generating an ephemeral random secret; existing sessions will not survive restarts.');
  sessionSecret = crypto.randomBytes(64).toString('hex');
}

app.use(session({
  secret: sessionSecret,
  name: 'connect.sid',
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 2 // 2 hours
  }
}))
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(fileUpload());

// Shared authentication guard. Enforces that the request carries a valid
// authenticated session before any protected handler runs. Backed by
// routes.isLoggedIn for compatibility with the existing auth logic.
function requireAuth(req, res, next) {
  // Prefer the existing isLoggedIn guard when available so behaviour is
  // consistent across the app; fall back to a strict session check.
  if (typeof routes.isLoggedIn === 'function') {
    return routes.isLoggedIn(req, res, function (err) {
      if (err) return next(err);
      if (!req.session || !req.session.user) {
        return res.status(401).send('Authentication required');
      }
      return next();
    });
  }
  if (!req.session || !req.session.user) {
    return res.status(401).send('Authentication required');
  }
  return next();
}

// Routes
app.use(routes.current_user);
app.get('/', routes.index);
app.get('/login', routes.login);
app.post('/login', routes.loginHandler);
app.get('/admin', requireAuth, routes.admin);
app.get('/account_details', requireAuth, routes.get_account_details);
app.post('/account_details', requireAuth, routes.save_account_details);
app.get('/logout', routes.logout);
app.post('/create', requireAuth, routes.create);
app.post('/destroy/:id', requireAuth, routes.destroy);
app.get('/edit/:id', requireAuth, routes.edit);
app.post('/update/:id', requireAuth, routes.update);
app.post('/import', requireAuth, routes.import);
app.get('/about_new', routes.about_new);
app.get('/chat', routes.chat.get);
app.put('/chat', requireAuth, routes.chat.add);
app.delete('/chat', requireAuth, routes.chat.delete);
app.use('/users', routesUsers)

// Static
app.use(st({ path: './public', url: '/public' }));

// Add the option to output (sanitized!) markdown
marked.setOptions({ sanitize: true });
app.locals.marked = marked;

// development only
if (app.get('env') == 'development') {
  app.use(errorHandler());
}

// Load secret token from environment. Never hardcode or log secrets.
var token = process.env.SECRET_TOKEN;
if (!token) {
  console.warn('Warning: SECRET_TOKEN environment variable is not set.');
}

http.createServer(app).listen(app.get('port'), function () {
  console.log('Express server listening on port ' + app.get('port'));
});