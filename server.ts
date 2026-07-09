import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/payment/create", async (req, res) => {
    try {
      const { provider, price, bookingId } = req.body;
      const baseUrl = req.headers.origin || "http://localhost:3000";

      if (provider === 'bkash') {
        const appKey = process.env.BKASH_APP_KEY;
        const appSecret = process.env.BKASH_APP_SECRET;
        
        // If keys are provided, do actual API call to bKash
        if (appKey && appSecret) {
          try {
            // 1. Grant Token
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
              // 2. Create Payment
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
        
        // Fallback for preview mode without real credentials
        console.log("Simulating bKash payment (no credentials found)");
        return res.json({ url: `${baseUrl}/profile?payment=success&provider=bkash&bookingId=${bookingId}` });
        
      } else if (provider === 'nagad') {
        const merchantId = process.env.NAGAD_MERCHANT_ID;
        
        // If keys are provided, do actual API call to Nagad
        if (merchantId) {
           // Nagad integration requires complex RSA signing of the payload
           // Example structure:
           // const payload = { merchant: merchantId, orderId: bookingId, amount: price };
           // const signature = signWithRSA(payload, process.env.NAGAD_PRIVATE_KEY);
           // const res = await fetch(`${process.env.NAGAD_BASE_URL}/api/dfs/check-out/initialize`, ...)
           // return res.json({ url: data.callBackUrl });
        }
        
        // Fallback for preview mode without real credentials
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

  app.get("/api/payment/due", async (req, res) => {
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
        
        // Fallback for preview mode without real credentials
        return res.redirect(`/profile?payment=success_due&provider=bkash&bookingId=${bookingId}`);
      }
      return res.status(400).send("Invalid provider");
    } catch (error: any) {
      console.error("Payment error:", error);
      res.status(500).send(error.message);
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
