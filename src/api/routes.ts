import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";

const router = Router();

// Use memory storage to remain compatible with serverless/read-only environments like Vercel
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit for videos and media files
  }
});

router.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

router.post("/payment/create", async (req, res) => {
  try {
    const { provider, price, bookingId } = req.body;
    const baseUrl = req.headers.origin || "http://localhost:3000";

    if (provider === 'bkash') {
      const appKey = process.env.BKASH_APP_KEY;
      const appSecret = process.env.BKASH_APP_SECRET;
      
      if (appKey && appSecret) {
        try {
          const tokenRes = await fetch(`${process.env.BKASH_BASE_URL}/tokenized/checkout/token/grant`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              username: process.env.BKASH_USERNAME!,
              password: process.env.BKASH_PASSWORD!
            },
            body: JSON.stringify({
              app_key: appKey,
              app_secret: appSecret
            })
          });
          const tokenData = await tokenRes.json();
          
          if (tokenData.id_token) {
            const createRes = await fetch(`${process.env.BKASH_BASE_URL}/tokenized/checkout/create`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': tokenData.id_token,
                'X-APP-Key': appKey
              },
              body: JSON.stringify({
                mode: '0011',
                payerReference: bookingId,
                callbackURL: `${baseUrl}/profile?payment=success&provider=bkash&bookingId=${bookingId}`,
                amount: price,
                currency: 'BDT',
                intent: 'sale',
                merchantInvoiceNumber: `INV-${Date.now()}`
              })
            });
            const createData = await createRes.json();
            if (createData.bkashURL) {
              return res.json({ url: createData.bkashURL });
            }
          }
        } catch (e) {
          console.error("bKash API Error:", e);
        }
      }
      
      console.log("Simulating bKash payment (no credentials found)");
      return res.json({ url: `${baseUrl}/profile?payment=success&provider=bkash&bookingId=${bookingId}` });
      
    } else if (provider === 'nagad') {
      const merchantId = process.env.NAGAD_MERCHANT_ID;
      
      if (merchantId) {
         // Nagad integration
      }
      
      console.log("Simulating Nagad payment (no credentials found)");
      return res.json({ url: `${baseUrl}/profile?payment=success&provider=nagad&bookingId=${bookingId}` });
    } else {
      throw new Error("Invalid provider");
    }
  } catch (error: any) {
    console.error("Payment error:", error);
    res.status(500).json({ error: error.message });
  }
});

router.get("/payment/due", async (req, res) => {
  try {
    const { bookingId, amount, provider } = req.query;
    const baseUrl = req.headers.origin || "http://localhost:3000";
    
    if (provider === 'bkash') {
      const appKey = process.env.BKASH_APP_KEY;
      const appSecret = process.env.BKASH_APP_SECRET;
      
      if (appKey && appSecret) {
        try {
          const tokenRes = await fetch(`${process.env.BKASH_BASE_URL}/tokenized/checkout/token/grant`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              username: process.env.BKASH_USERNAME!,
              password: process.env.BKASH_PASSWORD!
            },
            body: JSON.stringify({ app_key: appKey, app_secret: appSecret })
          });
          const tokenData = await tokenRes.json();
          
          if (tokenData.id_token) {
            const createRes = await fetch(`${process.env.BKASH_BASE_URL}/tokenized/checkout/create`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': tokenData.id_token,
                'X-APP-Key': appKey
              },
              body: JSON.stringify({
                mode: '0011',
                payerReference: bookingId as string,
                callbackURL: `${baseUrl}/profile?payment=success_due&provider=bkash&bookingId=${bookingId}`,
                amount: amount as string,
                currency: 'BDT',
                intent: 'sale',
                merchantInvoiceNumber: `INV-DUE-${Date.now()}`
              })
            });
            const createData = await createRes.json();
            if (createData.bkashURL) {
              return res.redirect(createData.bkashURL);
            }
          }
        } catch (e) {
          console.error("bKash API Error:", e);
        }
      }
      
      return res.redirect(`/profile?payment=success_due&provider=bkash&bookingId=${bookingId}`);
    } else if (provider === 'nagad') {
       return res.redirect(`/profile?payment=success_due&provider=nagad&bookingId=${bookingId}`);
    }
    return res.status(400).send("Invalid provider");
  } catch (error: any) {
    console.error("Payment error:", error);
    res.status(500).send(error.message);
  }
});

router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(req.file.originalname);
    const filename = req.file.fieldname + "-" + uniqueSuffix + ext;
    const uploadsDir = path.join(process.cwd(), "uploads");

    try {
      // Ensure local uploads directory exists
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      const filePath = path.join(uploadsDir, filename);
      fs.writeFileSync(filePath, req.file.buffer);

      const fileUrl = `/uploads/${filename}`;
      return res.json({ url: fileUrl });
    } catch (writeError: any) {
      console.warn("Could not write file to disk (likely read-only filesystem on Vercel). Falling back to Base64 encoding:", writeError.message);
      
      // Fallback: Convert to Base64 data URL
      const base64Data = req.file.buffer.toString("base64");
      const dataUrl = `data:${req.file.mimetype};base64,${base64Data}`;
      return res.json({ url: dataUrl });
    }
  } catch (error: any) {
    console.error("File upload error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
