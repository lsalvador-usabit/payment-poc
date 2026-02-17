import { useState } from 'react'
import './App.css'

function App() {
  const [form, setForm] = useState({
    nameOnCard: '',
    cardNumber: '',
    expiry: '',
    cvv: '',
    tokenId: '',
    creditInstallments: 1,
    paymentType: 'credit',
    capture: true,
    amountValue: '',
    expiresIn: '',
    expiresDate: '',
    instructions: '',
    paymentId: '',
    amountInDecimal: '',
  })

  const [activeTab, setActiveTab] = useState('token')
  const [isTokenizing, setIsTokenizing] = useState(false)
  const [isCharging, setIsCharging] = useState(false)
  const [isCapturing, setIsCapturing] = useState(false)
  const [result, setResult] = useState(null)
  const [paymentresult, setPaymentResult] = useState(null)
  const [captureResult, setCaptureResult] = useState(null)

  const onChange = (e) => {
    const { name, type, value, checked } = e.target
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  const onSubmitToken = async (e) => {
    e.preventDefault()
    setIsTokenizing(true)
    setResult(null)

    try {
      const res = await fetch('http://localhost:3001/api/card/tokenization', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(form),
      })

      const data = await res.json().catch(() => null)

      if (!res.ok) {
        const message = data?.error || `Request failed with status ${res.status}`
        setResult({ ok: false, message })
        return
      }

      setForm((prev) => ({ ...prev, tokenId: data.tokenId ?? '' }))
      setResult({ ok: true, message: `Dados enviados com sucesso (POC). Token ID: ${data.tokenId}`, tokenId: data.tokenId })
    } catch (err) {
      setResult({ ok: false, message: err?.message || 'Erro ao enviar requisição.' })
    } finally {
      setIsTokenizing(false)
    }
  }

  const onSubmitCharge = async (e) => {
    e.preventDefault()
    setIsCharging(true)
    setPaymentResult(null)

    try{
      const payload = { ...form, tokenId: form.tokenId || result?.tokenId }
      const res = await fetch('http://localhost:3001/api/payment/charge', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const data = await res.json().catch(() => null)

      if (!res.ok) {
        const message = data?.details || `Request failed with status ${res.status}`
        setPaymentResult({ ok: false, message })
        return
      }

      setForm((prev) => ({ ...prev, paymentId: data.paymentId ?? '' }))
      setPaymentResult({ ok: true, message: data?.error ?? `Pagamento realizado com sucesso (POC). Payment ID: ${data.paymentId}`, status: data?.status })
    } catch (err) {
      setPaymentResult({ ok: false, message: err?.details || 'Erro ao enviar requisição.' })
    } finally {
      setIsCharging(false)
    }
  }

  const onSubmitCapture = async (e) =>{
    e.preventDefault()
    setIsCapturing(true)
    setCaptureResult(null)

    try {
            const payload = { ...form, paymentId: form.paymentId || result?.paymentId }
      const res = await fetch('http://localhost:3001/api/payment/capture', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const data = await res.json().catch(() => null)

      if (!res.ok) {
        const message = data?.error || `Request failed with status ${res.status}`
        setCaptureResult({ ok: false, message })
        return
      }

      setCaptureResult({ ok: true, message: `Requisição capturada(POC). Status: ${data.status}`, status: data.status })
    } catch (err) {
      setCaptureResult({ ok: false, message: err?.message || 'Erro ao enviar requisição.' })
    } finally {
      setIsCapturing(false)
    }
  }

  return (
    <div className="container">
      <h1>Gateway POC</h1>
      <p className="subtitle">Formulário simples para envio de dados do cartão para a API Node.</p>

      <div className="row">
        <button
          className="button"
          type="button"
          onClick={() => setActiveTab('token')}
          disabled={activeTab === 'token'}
        >
          Tokenização
        </button>

        <button
          className="button"
          type="button"
          onClick={() => setActiveTab('charge')}
          disabled={activeTab === 'charge'}
        >
          Cobrança
        </button>

        <button
          className="button"
          type="button"
          onClick={() => setActiveTab('capture')}
          disabled={activeTab === 'capture'}
        >
          Captura
        </button>
      </div>

      {activeTab === 'token' && (
      <form className="form" onSubmit={onSubmitToken}>
        <div className="field">
          <label htmlFor="nameOnCard">Nome no cartão</label>
          <input
            id="nameOnCard"
            name="nameOnCard"
            value={form.nameOnCard}
            onChange={onChange}
            autoComplete="cc-name"
            placeholder="Ex: Maria Silva"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="cardNumber">Número do cartão</label>
          <input
            id="cardNumber"
            name="cardNumber"
            value={form.cardNumber}
            onChange={onChange}
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="4111 1111 1111 1111"
            required
          />
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="expiry">Data de expiração</label>
            <input
              id="expiry"
              name="expiry"
              value={form.expiry}
              onChange={onChange}
              autoComplete="cc-exp"
              placeholder="MM/AAAA"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="cvv">CVV</label>
            <input
              id="cvv"
              name="cvv"
              value={form.cvv}
              onChange={onChange}
              inputMode="numeric"
              autoComplete="cc-csc"
              placeholder="123"
              required
            />
          </div>
        </div>

        <button className="button" type="submit" disabled={isTokenizing}>
          {isTokenizing ? 'Enviando...' : 'Enviar'}
        </button>

        {result && (
          <div className={result.ok ? 'result ok' : 'result error'}>{result.message}</div>
        )}
      </form>
      )}

      {activeTab === 'charge' && (
      <form className="form" onSubmit={onSubmitCharge}>

        <div className="field">
          <label htmlFor="paymentType">Forma de pagamento</label>
          <select
            id="paymentType"
            name="paymentType"
            value={form.paymentType}
            onChange={onChange}
            required
          >
            <option value="credit">credit</option>
            <option value="pix">pix</option>
            <option value="boleto">boleto</option>
          </select>
        </div>

        {
          form.paymentType === "credit"? 
          <>
          <div className="field">
          <label htmlFor="capture">Capture</label>
          <input
            id="capture"
            name="capture"
            type="checkbox"
            checked={!!form.capture}
            onChange={onChange}
          />
        </div>

            <div className="field">
              <label htmlFor="tokenId">Token Id</label>
              <input
                id="tokenId"
                name="tokenId"
                type="text"
                value={form.tokenId}
                onChange={onChange}
                inputMode="text"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="creditInstallments">Parcelas</label>
              <input
                id="creditInstallments"
                name="creditInstallments"
                type="number"
                min={1}
                max={12}
                step={1}
                value={form.creditInstallments}
                onChange={onChange}
                inputMode="numeric"
                required
              />
            </div>
          </>
          : form.paymentType === "pix" ?
            <>
            <div className="field">
              <label htmlFor="expiresIn">Expiração (segundos)</label>
              <input
                id="expiresIn"
                name="expiresIn"
                type="number"
                min={1}
                step={1}
                value={form.expiresIn}
                onChange={onChange}
                inputMode="numeric"
                required
              />
            </div>
          </>
          : form.paymentType === "boleto" ?
            <>
              <div className="field">
                <label htmlFor="expiresDate">Data de expiração</label>
                <input
                  id="expiresDate"
                  name="expiresDate"
                  type="date"
                  value={form.expiresDate}
                  onChange={onChange}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="instructions">Instruções</label>
                <input
                  id="instructions"
                  name="instructions"
                  type="text"
                  maxLength={255}
                  value={form.instructions}
                  onChange={onChange}
                  required
                />
              </div>
            </>
          : null
        }
        

        <div className="field">
          <label htmlFor="amountValue">Total</label>
          <input 
            id="amountValue" 
            name="amountValue" 
            type="number"
            value={form.amountValue}
            onChange={onChange}
            required
          />
        </div>
        
        <button className="button" type="submit" disabled={isCharging}>
          {isCharging ? 'Realizando o pagamento...' : 'Pagar'}
        </button>

        {paymentresult && (
          <div className={
              //paymentresult.ok ? 'result ok' : 
              paymentresult.status === 'authorized' ? 'result ok' : 
              paymentresult.status === 'pending' ? 'result pending' : 
              paymentresult.status === 'pre_authorized' ? 'result pending' : 
              paymentresult.status === 'failed' ? 'result error' : 
              paymentresult.status === 'canceled' ? 'result error' : 
              paymentresult.status === 'voided' ? 'result error' : 
              paymentresult.status === 'charged_back' ? 'result error' : 
              paymentresult.status === 'refund_pending' ? 'result error' : 
              paymentresult.status === 'capture_pending' ? 'result error' : 
              'result error'
            }>
              <p>{`Status: ${paymentresult.status}`}</p>
              <p>{`Mensagem: ${paymentresult.message}`}</p>
            </div>
        )}
      </form>
      )}

      {activeTab === 'capture' && (
      <form className="form" onSubmit={onSubmitCapture}>

        <div className="field">
          <label htmlFor="paymentId">Id de Cobrança</label>
          <input
            id="paymentId"
            name="paymentId"
            type="text"
            value={form.paymentId}
            onChange={onChange}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="amountInDecimal">Total</label>
          <input 
            id="amountInDecimal" 
            name="amountInDecimal" 
            type="number"
            value={form.amountInDecimal}
            onChange={onChange}
            required
          />
        </div>

        <button className="button" type="submit" disabled={isCapturing}>
          {isCapturing ? 'Efetivando o pagamento...' : 'Efetivar'}
        </button>

        {captureResult && (
          <div className={captureResult.ok ? 'result ok' : 'result error'}>{captureResult.message}</div>
        )}
      </form>
      )}
    </div>
  )
}

export default App
