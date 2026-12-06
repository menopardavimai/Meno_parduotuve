import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "super_slaptas";

export const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (typeof authHeader !== "string") {
    return res.status(401).json({ message: "Neautorizuota, nerastas tokenas" });
  }

  const match = authHeader.trim().match(/^Bearer\s+(\S+)$/i);
  if (!match) {
    return res
      .status(401)
      .json({ message: "Neautorizuota, netinkamas tokeno formatas" });
  }

  const token = match[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = decoded?.userId || decoded?.id || decoded?._id;

    if (!userId) {
      return res.status(401).json({ message: "Neautorizuota, blogas tokenas" });
    }

    req.userId = userId;
    return next();
  } catch {
    return res.status(401).json({ message: "Neautorizuota, blogas tokenas" });
  }
};
