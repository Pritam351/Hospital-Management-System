export const sendSuccess = (
  res,
  { statusCode = 200, message = "Request successful", data = null, meta = undefined } = {}
) => {
  const response = {
    success: true,
    message,
    data,
  };

  if (meta !== undefined) {
    response.meta = meta;
  }

  return res.status(statusCode).json(response);
};

export const sendCreated = (res, data, message = "Resource created") =>
  sendSuccess(res, { statusCode: 201, message, data });

export const sendNoContent = (res) => res.status(204).send();
