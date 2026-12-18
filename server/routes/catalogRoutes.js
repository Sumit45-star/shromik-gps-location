const express = require('express')
const { listCategories, listLocations } = require('../controllers/adminController')

const router = express.Router()
router.get('/categories', listCategories)
router.get('/locations', listLocations)

module.exports = router
