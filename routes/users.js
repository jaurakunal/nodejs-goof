var express = require('express')
var typeorm = require("typeorm");

var router = express.Router()
module.exports = router

// Explicit allowlist of fields that are safe to expose via the API.
// Never include password hashes, tokens, email, or other sensitive attributes.
const PUBLIC_USER_FIELDS = ["id", "name", "address", "role"]

router.get('/', async (req, res, next) => {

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

router.post('/', async (req, res, next) => {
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