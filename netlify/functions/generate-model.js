export default async (req, res) => {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const { prompt } = body;
    const tripoApiKey = process.env.TRIPO_API_KEY;

    if (!tripoApiKey) throw new Error('Missing TRIPO_API_KEY');

    // 1. Tripo3D မှာ Model ထုတ်ဖို့ တောင်းဆိုခြင်း
    const createRes = await fetch('https://api.tripo3d.ai/v2/openapi/task', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${tripoApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        type: "text_to_model",
        prompt: prompt
      })
    });

    const createData = await createRes.json();
    const taskId = createData?.data?.task_id;

    if (!taskId) throw new Error('Failed to create task on Tripo3D');

    // 2. Status စစ်ဆေးခြင်း (Polling)
    let modelUrl = null;
    let isCompleted = false;
    let attempts = 0;

    // စက္ကန့် ၃၀ ခန့် စောင့်ပေးမှာဖြစ်ပါတယ်
    while (!isCompleted && attempts < 30) {
      await new Promise(resolve => setTimeout(resolve, 2000)); // စက္ကန့် ၂ ခန့်စောင့်
      
      const statusRes = await fetch(`https://api.tripo3d.ai/v2/openapi/task/${taskId}`, {
        headers: { 'Authorization': `Bearer ${tripoApiKey}` }
      });
      const statusData = await statusRes.json();
      const taskStatus = statusData?.data?.status;
      
      if (taskStatus === 'success') {
        // Tripo3D က Model URL (pbr_model) ကို ပြန်ပေးပါတယ်
        modelUrl = statusData.data.output?.pbr_model || statusData.data.output?.model;
        isCompleted = true;
      } else if (taskStatus === 'failed') {
        throw new Error('Tripo3D API Generation Failed');
      }
      attempts++;
    }

    if (!modelUrl) throw new Error('Timeout waiting for 3D model');

    res.status(200).json({ success: true, modelUrl });

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: error.message });
  }
};