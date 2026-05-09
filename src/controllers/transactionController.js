const transactionService = require("../services/transactionService");

const getAll = async (req, res, next) => {
  try {
    const result = await transactionService.getAll(req.query);
    res.json({ success: true, data: result.rows, total: result.total });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAll };
