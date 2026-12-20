import { env } from "../config/env.js";

function describeError(error) {
  if (error.code === "LIMIT_FILE_SIZE") {
    return { statusCode: 413, message: "Uploaded file is too large for this category." };
  }
  if (error.code === 11000) {
    return { statusCode: 409, message: "A record with the same unique details already exists." };
  }
  if (error.type === "entity.parse.failed") {
    return { statusCode: 400, message: "Invalid JSON body." };
  }

  const statusCode = error.statusCode || 500;
  let message = statusCode >= 500 ? "Something went wrong" : error.message || "Something went wrong";
  if (env.nodeEnv === "production" && /mongo|cast to|validation failed|e11000/i.test(message)) {
    message = "A processing error occurred with the provided input.";
  }
  return { statusCode, message, includeDetails: env.nodeEnv !== "production" };
}

export function errorHandler(error, req, res, _next) {
  const { statusCode, message, includeDetails } = describeError(error);
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      route: req.originalUrl.split("?", 1)[0],
      method: req.method,
      userId: req.user?.id || "unauthenticated",
      statusCode,
      errorType: error.name,
      errorMessage: includeDetails ? error.message : undefined,
      stack: includeDetails ? error.stack : undefined
    })
  );

  const responsePayload = {
    success: false,
    message
  };

  if (error.requiresVerification) {
    responsePayload.requiresVerification = true;
  }

  if (includeDetails) {
    responsePayload.stack = error.stack;
  }

  res.status(statusCode).json(responsePayload);
}
