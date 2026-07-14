var express = require('express')
var typeorm = require("typeorm");

var router = express.Router()
module.exports = router

// Explicit allowlist of fields that are safe to expose via the API.
// Never include password hashes, tokens, email, or other sensitive attributes.
const PUBLIC_USER_FIELDS = ["id", "name", "address", "role"]

// Constrained set of roles that may be assigned via the API.
const ASSIGNABLE_ROLES = ["user", "admin"]

// Authentication middleware — verifies the request carries a valid
// authenticated session/user. Adjust to whatever auth mechanism the
// app actually uses (session, JWT, etc). Rejects unauthenticated calls.
function requireAuth(req, res, next) {
  if (!req.user || !req.user.id) {
    return res.status(401).json({ error: "Authentication required" })
  }
  return next()
}

// Authorization middleware — requires the authenticated user to be an admin.
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Forbidden" })
  }
  return next()
}

router.get('/', requireAuth, async (req, res, next) => {

  const mongoConnection = typeorm.getConnection('mysql')
  const repo = mongoConnection.getRepository("Users")

  // hard-coded getting account id of 1
  // as a rpelacement to getting this from the session and such
  // (just imagine that we implemented auth, etc)
  const results = await repo.find({
    where: { id: 1 },
    select: PUBLIC_USER_FIELDS,
  })

  // Defense-in-depth: map to an explicit response DTO so that even if
  // the ORM returns additional columns, only safe fields are serialized.
  const safeResults = (results || []).map((u) => ({
    id: u.id,
    name: u.name,
    address: u.address,
    role: u.role,
  }))

  // Log Object's where property for debug reasons:
  console.log('The Object.where property is set to: ', {}.where)
  console.log(safeResults)

  return res.json(safeResults)

})

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const mongoConnection = typeorm.getConnection('mysql')
    const repo = mongoConnection.getRepository("Users")

    // Explicitly whitelist assignable fields — never bind req.body directly.
    const user = {}
    user.name = typeof req.body.name === "string" ? req.body.name : null
    user.address = typeof req.body.address === "string" ? req.body.address : null

    // Role is server-controlled: only accept values from a constrained
    // enum, and only when set by an authenticated admin (enforced above).
    // Default to the least-privileged role.
    if (req.body.role && ASSIGNABLE_ROLES.includes(req.body.role)) {
      user.role = req.body.role
    } else {
      user.role = "user"
    }

    const savedRecord = await repo.save(user)
    console.log("Post has been saved: ", savedRecord)
    return res.sendStatus(200)

  } catch (err) {
    console.error(err)
    console.log({}.where)
    next();
  }
})