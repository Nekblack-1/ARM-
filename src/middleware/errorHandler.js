class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}

const errorHandler = (err, req, res, next) => {
  let { statusCode = 500, message } = err;

  // PostgreSQL-специфичные ошибки
  if (err.code === "23505") {
    statusCode = 409;
    message = "Запись с такими данными уже существует";
    if (err.detail) {
      const match = err.detail.match(/\((.+?)\)=\((.+?)\)/);
      if (match)
        message = `Дублирование: поле "${match[1]}" = "${match[2]}" уже занято`;
    }
  } else if (err.code === "23503") {
    statusCode = 409;
    message = "Нарушение связей: связанная запись не найдена или используется";
  } else if (err.code === "23514") {
    statusCode = 400;
    message = "Нарушение ограничения данных (check constraint)";
  } else if (err.code === "22P02") {
    statusCode = 400;
    message = "Неверный формат данных";
  }

  if (process.env.NODE_ENV === "development") {
    console.error("[ERROR]", err);
  }

  res.status(statusCode).json({
    success: false,
    error: message || "Внутренняя ошибка сервера",
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

const notFound = (req, res) => {
  res
    .status(404)
    .json({ success: false, error: `Маршрут ${req.originalUrl} не найден` });
};

module.exports = { AppError, errorHandler, notFound };
