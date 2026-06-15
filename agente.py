from flask import Flask, request, Response, jsonify
from flask_cors import CORS
import ollama
import json

app = Flask(__name__)
CORS(app)  # Permite que Electron se conecte sin bloqueos de seguridad

MODELO = "llama3:8b"  # "llama3:8b" es mi modelo descargado en ollama 

@app.route('/api/chat', methods=['POST'])
def chat_stream():
    data = request.json
    prompt = data.get('prompt', '')
    
    if not prompt:
        return jsonify({"error": "Falta el prompt"}), 400

    def generate():
        try:
            # Llamada oficial por streaming usando el SDK de Ollama
            stream = ollama.chat(
                model=MODELO,
                messages=[{'role': 'user', 'content': prompt}],
                stream=True
            )
            for chunk in stream:
                # Extraemos el contenido del token y lo enviamos inmediatamente
                text_token = chunk['message']['content']
                yield f"data: {json.dumps({'response': text_token})}\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'response': f'Error en el Agente de Python: {str(e)}'})}\n\n"

    return Response(generate(), mimetype='text/event-stream')

if __name__ == '__main__':
    print("🚀 Servidor del Agente Python corriendo en http://localhost:5000")
    app.run(port=5000, debug=False)