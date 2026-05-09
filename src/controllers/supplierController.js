const supplierService = require("../services/supplierService");

const getAll = async (req, res, next) => {
  try {
    res.json({ success: true, data: await supplierService.getAll(req.query) });
  } catch (err) {
    next(err);
  }
};

const getById = async (req, res, next) => {
  try {
    res.json({
      success: true,
      data: await supplierService.getById(req.params.id),
    });
  } catch (err) {
    next(err);
  }
};

const create = async (req, res, next) => {
  try {
    res
      .status(201)
      .json({ success: true, data: await supplierService.create(req.body) });
  } catch (err) {
    next(err);
  }
};

const update = async (req, res, next) => {
  try {
    res.json({
      success: true,
      data: await supplierService.update(req.params.id, req.body),
    });
  } catch (err) {
    next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    res.json({
      success: true,
      ...(await supplierService.remove(req.params.id)),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAll, getById, create, update, remove };
