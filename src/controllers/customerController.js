const customerService = require("../services/customerService");

const getAll = async (req, res, next) => {
  try {
    res.json({ success: true, data: await customerService.getAll(req.query) });
  } catch (err) {
    next(err);
  }
};

const getById = async (req, res, next) => {
  try {
    res.json({
      success: true,
      data: await customerService.getById(req.params.id),
    });
  } catch (err) {
    next(err);
  }
};

const create = async (req, res, next) => {
  try {
    res
      .status(201)
      .json({ success: true, data: await customerService.create(req.body) });
  } catch (err) {
    next(err);
  }
};

const update = async (req, res, next) => {
  try {
    res.json({
      success: true,
      data: await customerService.update(req.params.id, req.body),
    });
  } catch (err) {
    next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    res.json({
      success: true,
      ...(await customerService.remove(req.params.id)),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAll, getById, create, update, remove };
