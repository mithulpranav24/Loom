import os
import requests
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from googleapiclient.discovery import build
from google import genai
from google.genai import types
from urllib.parse import urlparse, parse_qs
from dotenv import load_dotenv

load_dotenv()
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"]
)

youtube = build("youtube", "v3", developerKey=os.getenv("YOUTUBE_API_KEY"))
gemini_client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))


class ChatMessage(BaseModel):
    role: str
    content: str


class LoomRequest(BaseModel):
    draft: str
    url: str
    history: list[ChatMessage] = []


def extract_reddit_comments(json_data):
    comments_list = []

    def parse_recursive(children):
        for child in children:
            if child['kind'] == 't1':
                data = child['data']
                comments_list.append({
                    "author": data.get('author', '[deleted]'),
                    "body": data.get('body', ''),
                    "ups": data.get('ups', 0)
                })
                replies = data.get('replies')
                if replies and isinstance(replies, dict):
                    parse_recursive(replies.get('data', {}).get('children', []))

    if isinstance(json_data, list) and len(json_data) > 1:
        parse_recursive(json_data[1].get('data', {}).get('children', []))
    return comments_list


@app.post("/check")
async def check_loom(request: LoomRequest):
    print(f"📥 Contextual Analysis for: {request.url}")
    thread_data = ""
    page_context = ""

    clean_url = request.url.split('?')[0].rstrip('/')

    if "reddit.com" in request.url:
        json_url = f"{clean_url}.json"
        headers = {'User-Agent': 'Loom-Hackathon-Bot/2.0'}
        res = requests.get(json_url, headers=headers).json()


        post_data = res[0]['data']['children'][0]['data']
        page_context = f"REDDIT POST TITLE: {post_data.get('title')}\nPOST BODY: {post_data.get('selftext')}"

        comments = extract_reddit_comments(res)
        thread_data = "\n---\n".join([f"[{c['ups']} ↑] {c['author']}: {c['body']}" for c in comments[:250]])

    elif "youtube.com" in request.url:
        video_id = parse_qs(urlparse(request.url).query).get("v", [None])[0]
        if video_id:

            vid_res = youtube.videos().list(part="snippet", id=video_id).execute()
            if vid_res['items']:
                snippet = vid_res['items'][0]['snippet']
                page_context = f"YOUTUBE VIDEO TITLE: {snippet.get('title')}\nDESCRIPTION: {snippet.get('description')[:500]}..."

            yt_res = youtube.commentThreads().list(part="snippet", videoId=video_id, maxResults=50,
                                                   textFormat="plainText").execute()
            thread_data = "\n---\n".join(
                [item["snippet"]["topLevelComment"]["snippet"]["textDisplay"] for item in yt_res.get("items", [])])

    system_instruction = f"""
    You are Loom, an AI assistant for YouTube/Reddit comments and deeply understands the current page context.
    You help users engage with online threads (YouTube/Reddit).
    
    PAGE SUBJECT:
    {page_context}
    
    EXISTING COMMENTS:
    {thread_data}


    YOUR RULES:
    1. If the user provides a DRAFT, check if it's redundant/already answered in the EXISTING COMMENTS.
    2. If the user has any queries/question you have to answer it using the EXISTING COMMENTS. if the answer is not in the EXISTING COMMENTS, answer it from what you know or search it up but clearly mention that the answer you are giving was not in the EXISTING COMMENTS.
    3. If the answer isn't in the thread, say so and suggest how they could ask it better.
    4. Keep responses concise and use Markdown.
    """

    contents = [{"role": msg.role, "parts": [{"text": msg.content}]} for msg in request.history]
    contents.append({"role": "user", "parts": [{"text": request.draft}]})

    try:
        res = gemini_client.models.generate_content(
            model="gemini-3-flash-preview",
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                thinking_config=types.ThinkingConfig(thinking_level="medium")
            )
        )
        return {"analysis": res.text}
    except Exception as e:
        return {"analysis": f"Gemini Error: {str(e)}"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)