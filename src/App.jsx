import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import ModelViewer from './ModelViewer'

function App() {
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [modelUrl, setModelUrl] = useState(null)
  const [history, setHistory] = useState([])

  useEffect(() => {
    async function fetchHistory() {
      const { data } = await supabase.from('models').select('*').order('created_at', { ascending: false }).limit(5)
      if (data) setHistory(data)
    }
    fetchHistory()
  }, [modelUrl])

  const handleGenerate = async () => {
    if (!prompt) return alert('Prompt ထည့်ပါ')
    setLoading(true)
    setModelUrl(null)

    const { data, error } = await supabase
      .from('models')
      .insert([{ prompt, status: 'pending' }])
      .select()

    if (error) {
      console.error(error)
      setLoading(false)
      return
    }

    const modelId = data[0].id

    try {
      const response = await fetch('/.netlify/functions/generate-model', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, modelId })
      })

      const result = await response.json()

      if (result.modelUrl) {
        setModelUrl(result.modelUrl)
        await supabase.from('models').update({ status: 'completed', model_url: result.modelUrl }).eq('id', modelId)
      } else {
        await supabase.from('models').update({ status: 'failed' }).eq('id', modelId)
        alert('3D Model ဖန်တီးမှု မအောင်မြင်ပါ')
      }
    } catch (err) {
      console.error(err)
    }
    setLoading(false)
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px', fontFamily: 'sans-serif' }}>
      <h1>3D Model Generator (AI)</h1>
      
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <input 
          type="text" 
          value={prompt} 
          onChange={(e) => setPrompt(e.target.value)} 
          placeholder="ဥပမာ - A cute robot"
          style={{ flexGrow: 1, padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
        />
        <button onClick={handleGenerate} disabled={loading} style={{ padding: '10px 20px', cursor: 'pointer', background: '#007bff', color: 'white', border: 'none', borderRadius: '4px' }}>
          {loading ? 'Generating...' : 'Generate'}
        </button>
      </div>

      {loading && <p>AI က 3D Model ဖန်တီးနေပါသည်... (စက္ကန့် ၃၀ ခန့်ကြာနိုင်ပါသည်)</p>}
      
      {modelUrl && (
        <div style={{ marginBottom: '20px' }}>
          <h3>ရလဒ်:</h3>
          <ModelViewer url={modelUrl} />
        </div>
      )}

      <h3>မှတ်တမ်း (History)</h3>
      <ul style={{ listStyleType: 'none', padding: 0 }}>
        {history.map((item) => (
          <li key={item.id} style={{ cursor: 'pointer', marginBottom: '5px', color: item.model_url ? 'blue' : 'gray', textDecoration: 'underline' }}
              onClick={() => item.model_url && setModelUrl(item.model_url)}>
            {item.prompt} - ({item.status})
          </li>
        ))}
      </ul>
    </div>
  )
}

export default App