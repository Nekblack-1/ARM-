const orderService = require("../services/orderService");

const getAll = async (req, res, next) => {
  try {
    res.json({ success: true, data: await orderService.getAll(req.query) });
  } catch (err) {
    next(err);
  }
};

const getById = async (req, res, next) => {
  try {
    res.json({
      success: true,
      data: await orderService.getById(req.params.id),
    });
  } catch (err) {
    next(err);
  }
};

const create = async (req, res, next) => {
  try {
    res
      .status(201)
      .json({ success: true, data: await orderService.create(req.body) });
  } catch (err) {
    next(err);
  }
};

const complete = async (req, res, next) => {
  try {
    const data = await orderService.complete(
      req.params.id,
      req.body.created_by || "system",
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const cancel = async (req, res, next) => {
  try {
    res.json({ success: true, data: await orderService.cancel(req.params.id) });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAll, getById, create, complete, cancel };
