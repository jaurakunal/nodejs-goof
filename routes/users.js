var express = require('express')
var typeorm = require("typeorm");

var router = express.Router()
module.exports = router

// Authentication middleware — expects upstream middleware (e.g. session or JWT)
// to populate req.user with { id, role, ... } for authenticated requests.
function requireAuth(req, res, next) {
  const user = req.user || (req.session && req.session.user)
  if (!user || !user.id) {
    return res.status(401).json({ error: 'Authentication required' })
  }
  req.authUser = user
  return next()
}

function requireAdmin(req, res, next) {
  if (!req.authUser || req.authUser.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: admin role required' })
  }
  return next()
}

router.get('/', requireAuth, async (req, res, next) => {

  const mongoConnection = typeorm.getConnection('mysql')
  const repo = mongoConnection.getRepository("Users")

  // Derive the current user id from the authenticated session
  const results = await repo.find({ id: req.authUser.id })

  // Log Object's where property for debug reasons:
  console.log('The Object.where property is set to: ', {}.where)
  console.log(results)

  return res.json(results)

})

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const mongoConnection = typeorm.getConnection('mysql')
    const repo = mongoConnection.getRepository("Users")

    const user = {}
    user.name = req.body.name
    user.address = req.body.address
    user.role = req.body.role

    const savedRecord = await repo.save(user)
    console.log("Post has been saved: ", savedRecord)
    return res.sendStatus(200)

  } catch (err) {
    console.error(err)
    console.log({}.where)
    next();
  }
})