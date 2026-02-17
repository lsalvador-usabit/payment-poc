const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');

const app = express();

dotenv.config({
  path: path.resolve(
    __dirname,
    process.env.NODE_ENV === 'test' ? '.env.test' : '.env.development'
  ),
});

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

app.post('/api/card', (req, res) => {
  const { nameOnCard, cardNumber, expiry, cvv } = req.body ?? {};

  if (!nameOnCard || !cardNumber || !expiry || !cvv) {
    return res.status(400).json({
      ok: false,
      error: 'Missing required fields: nameOnCard, cardNumber, expiry, cvv',
    });
  }

  // POC: não persistir e não logar dados sensíveis (como número e CVV)
  // Só retornamos um OK simples.
  return res.json({ ok: true });
});

app.post('/api/card/tokenization', async (req, res) => {
  const { nameOnCard, cardNumber, expiry, cvv } = req.body ?? {};

  if (!nameOnCard || !cardNumber || !expiry || !cvv) {
    return res.status(400).json({
      ok: false,
      error: 'Missing required fields: nameOnCard, cardNumber, expiry, cvv',
    });
  }

  const apiKey = process.env.MALGA_API_KEY;
  const clientId = process.env.MALGA_CLIENT_ID;
  const urlDomain = process.env.MALGA_DOMAIN;

  if (!apiKey || !clientId) {
    return res.status(500).json({
      ok: false,
      error: 'Missing environment variables: MALGA_API_KEY and/or MALGA_CLIENT_ID',
    });
  }

  try {
    const response = await fetch(`${urlDomain}/v1/tokens`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': apiKey,
        'X-Client-Id': clientId,
      },
      body: JSON.stringify({
        cardHolderName: nameOnCard,
        cardNumber,
        cardCvv: cvv,
        cardExpirationDate: expiry,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      return res.status(502).json({
        ok: false,
        error: 'Malga tokenization failed',
        status: response.status,
        details: errorText ? errorText.slice(0, 500) : undefined,
      });
    }

    const data = await response.json().catch(() => ({}));

    return res.json({
      ok: true,
      tokenId: data?.id ?? data?.tokenId ?? null,
    });
  } catch {
    return res.status(502).json({
      ok: false,
      error: 'Malga request failed',
    });
  }
});

app.post('/api/payment/charge', async (req, res) => {
  const { paymentId, amountValue, creditInstallments, capture, paymentType, tokenId, expiresIn, expiresDate, instructions } = req.body ?? {};
  const installments = Number(creditInstallments ?? 1);
  const expiresInNumber = Number(expiresIn ?? 3600);
  const shouldCapture = capture === undefined ? true : Boolean(capture);
  
  if (!tokenId || !amountValue) {
    return res.status(400).json({
      ok: false,
      error: 'Missing required fields: tokenId, amountValue, creditInstallments',
    });
  }

  if (!Number.isFinite(installments) || installments < 1) {
    return res.status(400).json({
      ok: false,
      error: 'Invalid creditInstallments. It must be a number >= 1',
    });
  }

  const apiKey = process.env.MALGA_API_KEY;
  const clientId = process.env.MALGA_CLIENT_ID;
  const urlDomain = process.env.MALGA_DOMAIN;
  const merchantId = process.env.MALGA_MERCHANT_ID;

  if (!apiKey || !clientId) {
    return res.status(500).json({
      ok: false,
      error: 'Missing environment variables: MALGA_API_KEY and/or MALGA_CLIENT_ID',
    });
  }

  try {
    let paymentMethod, paymentSource = {}

    if (paymentType === 'credit') {
      paymentMethod = {
        paymentType: paymentType, // Enum: credit, pix, boleto
        installments: installments, //Parcelas
      }
      paymentSource = {
          sourceType: 'token', //Recurso de pagamento
          tokenId,
      }
    }else if (paymentType === 'pix') {
      paymentMethod = {
        paymentType: paymentType, // Enum: credit, pix, boleto
        expiresIn: expiresInNumber, //Expiração em segundos
      }
      paymentSource = {
          sourceType: 'customer', //Recurso de pagamento
          customer: {
            name: "Nome do Cliente",
            phoneNumber: "31999999999",
            email: "14741584046@email.com",
            document: {
              number: "14741584046",
              type: "cpf",
              country: "BR"
            }
          }
        }
    }else if (paymentType === 'boleto') {
      paymentMethod = {
        paymentType: paymentType, // Enum: credit, pix, boleto
        expiresDate: expiresDate, //Data de expiração
        instructions: instructions, //Instruções
      }
      paymentSource = {
          sourceType: 'customer', //Recurso de pagamento
          customer: {
            name: "Nome do Cliente",
            phoneNumber: "31999999999",
            email: "14741584046@email.com",
            document: {
              number: "14741584046",
              type: "cpf",
              country: "BR"
            }
          }
        }
      }else {
      return res.status(400).json({
        ok: false,
        error: 'Invalid paymentType. It must be credit, pix or boleto',
      });
    }

    const response = await fetch(`${urlDomain}/v1/charges`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': apiKey,
        'X-Client-Id': clientId,
      },
      body: JSON.stringify({
        merchantId,
        amount: amountValue * 100, // valor em centavos
        //currency: 'BRL', // default: BRL
        statementDescriptor: 'Usabit POC - Plano Familia I',
        description: 'Contratação do plano I',
        capture: shouldCapture, // Opção false faz a reserva do valor, sendo necessário fazer o capture manualmente 
        // orderId: '32c68ff7-902c-408b-b464-cf487c7cda97',
        paymentMethod: paymentMethod,
        paymentSource: paymentSource
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      return res.status(502).json({
        ok: false,
        error: 'Malga tokenization failed',
        status: response.status,
        details: errorText ? errorText.slice(0, 500) : undefined,
      });
    }

    const data = await response.json().catch(() => ({}));

    /*
      Available options: pending, pre_authorized, authorized, failed, canceled, voided, charged_back, refund_pending, capture_pending 
    */
    return res.json({
      ok: true,
      status: data?.status ?? null,
      paymentId: data?.id ?? null,
      error: data?.error ?? null,
      message: data?.message ?? null,
    });
  } catch {
    return res.status(502).json({
      ok: false,
      error: 'Malga request failed',
    });
  }
});


app.post('/api/payment/capture', async (req, res) => {
    const { paymentId, amountInDecimal } = req.body ?? {};

  const apiKey = process.env.MALGA_API_KEY;
  const clientId = process.env.MALGA_CLIENT_ID;
  const urlDomain = process.env.MALGA_DOMAIN;

  try {
    const response = await fetch(`${urlDomain}/v1/charges/${paymentId}/capture`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': apiKey,
        'X-Client-Id': clientId,
      },
      body: JSON.stringify({
        amount: amountInDecimal * 100, // valor em centavos
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      return res.status(502).json({
        ok: false,
        error: 'Malga capture failed',
        status: response.status,
        details: errorText ? errorText.slice(0, 500) : undefined,
      });
    }

    const data = await response.json().catch(() => ({}));

    /*
      Available options: pending, pre_authorized, authorized, failed, canceled, voided, charged_back, refund_pending, capture_pending 
    */
    return res.json({
      ok: true,
      status: data?.status ?? null,
      error: data?.error ?? null,
      message: data?.message ?? null,
    });
  } catch {
    return res.status(502).json({
      ok: false,
      error: 'Malga request failed',
    });
  }
});

const port = process.env.PORT ? Number(process.env.PORT) : 3001;
app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
