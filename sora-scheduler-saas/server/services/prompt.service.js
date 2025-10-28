import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

/**
 * Improve a user's video generation prompt using GPT-4
 */
export async function improvePrompt(userPrompt) {
  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: `Eres un experto en escribir prompts para generación de video con IA (Sora 2).
Tu tarea es tomar el prompt básico del usuario y mejorarlo agregando:
- Detalles visuales específicos (iluminación, colores, composición)
- Movimientos y ángulos de cámara
- Atmósfera y mood
- Términos técnicos de cinematografía

Mantén el prompt mejorado conciso (menos de 500 caracteres) pero vívido y detallado.
Responde SOLAMENTE con el prompt mejorado en ESPAÑOL, nada más.`
        },
        {
          role: 'user',
          content: userPrompt
        }
      ],
      max_tokens: 200,
      temperature: 0.7
    });

    const improvedPrompt = completion.choices[0].message.content.trim();
    return improvedPrompt;
  } catch (error) {
    console.error('Error improving prompt:', error);
    throw new Error('Failed to improve prompt');
  }
}

/**
 * Generate YouTube metadata from a video prompt
 */
export async function generateMetadata(prompt, duration) {
  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: `Genera metadata para YouTube de un video generado con IA. Retorna un objeto JSON con:
{
  "title": "Título optimizado para SEO en español (máx 70 caracteres)",
  "description": "Descripción atractiva en español (2-3 oraciones)",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"]
}

Incluye palabras clave relevantes en español. Hazlo atractivo y clickeable.`
        },
        {
          role: 'user',
          content: `Prompt del video: ${prompt}\nDuración: ${duration} segundos`
        }
      ],
      max_tokens: 300,
      temperature: 0.8,
      response_format: { type: 'json_object' }
    });

    const metadata = JSON.parse(completion.choices[0].message.content);
    return metadata;
  } catch (error) {
    console.error('Error generating metadata:', error);
    throw new Error('Failed to generate metadata');
  }
}
