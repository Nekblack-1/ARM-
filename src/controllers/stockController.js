const stockService = require("../services/stockService");

const getAll = async (req, res, next) => {
  try {
    res.json({ success: true, data: await stockService.getAll(req.query) });
  } catch (err) {
    next(err);
  }
};

const getWarehouses = async (req, res, next) => {
  try {
    res.json({ success: true, data: await stockService.getWarehouses() });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAll, getWarehouses };
