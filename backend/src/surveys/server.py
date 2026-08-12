import json
import pymysql
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class SurveyResponse(BaseModel):
    master_question_id: int
    company_id: int
    survey_name: str
    description: str
    question_schema: dict
    created_by: int

def get_db_connection():
    return pymysql.connect(
        host='localhost',
        port=3306,
        user='root',
        password='12345678',
        db='survey_db',
        autocommit=True
    )

@app.post("/api/surveys")
def save_survey(response: SurveyResponse):
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            sql = """
                INSERT INTO surveys 
                (master_question_id, company_id, survey_name, question_schema, created_by) 
                VALUES (%s, %s, %s, %s, %s)
            """
            cursor.execute(sql, (
                response.master_question_id,
                response.company_id,
                response.survey_name,
                json.dumps(response.question_schema),
                response.created_by
            ))
        conn.close()
        return {"message": "Survey saved successfully!", "success": True}
    except Exception as e:
        print(f"Error saving survey: {e}")
        return {"message": str(e), "success": False}

@app.get("/api/surveys")
def get_surveys():
    try:
        conn = get_db_connection()
        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute("SELECT * FROM surveys ORDER BY id DESC")
            rows = cursor.fetchall()
            
        # Parse question_schema from JSON string back to dict
        for row in rows:
            if row.get('question_schema') and isinstance(row['question_schema'], str):
                try:
                    row['question_schema'] = json.loads(row['question_schema'])
                except:
                    pass
        conn.close()
        return {"success": True, "data": rows}
    except Exception as e:
        print(f"Error fetching surveys: {e}")
        return {"success": False, "message": str(e)}

@app.get("/api/master-questions")
def get_master_questions():
    try:
        conn = get_db_connection()
        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute("SELECT * FROM master_questions ORDER BY id ASC")
            rows = cursor.fetchall()
        for row in rows:
            if row.get('question_schema') and isinstance(row['question_schema'], str):
                try:
                    row['question_schema'] = json.loads(row['question_schema'])
                except:
                    pass
            if row.get('created_at'):
                row['created_at'] = str(row['created_at'])
        conn.close()
        return {"success": True, "data": rows}
    except Exception as e:
        print(f"Error fetching master_questions: {e}")
        return {"success": False, "message": str(e)}

@app.delete("/api/surveys/{survey_id}")
def delete_survey(survey_id: int):
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("DELETE FROM surveys WHERE id = %s", (survey_id,))
        conn.close()
        return {"success": True, "message": "Deleted successfully"}
    except Exception as e:
        print(f"Error deleting survey: {e}")
        return {"success": False, "message": str(e)}

@app.put("/api/surveys/{survey_id}")
def update_survey(survey_id: int, response: SurveyResponse):
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            sql = """
                UPDATE surveys 
                SET survey_name = %s, question_schema = %s
                WHERE id = %s
            """
            cursor.execute(sql, (
                response.survey_name,
                json.dumps(response.question_schema),
                survey_id
            ))
        conn.close()
        return {"success": True, "message": "Updated successfully"}
    except Exception as e:
        print(f"Error updating survey: {e}")
        return {"success": False, "message": str(e)}

from fastapi import Request
@app.post("/api/v1/glide/surveys/{survey_id}/files/{file_type}/")
async def upload_file(survey_id: str, file_type: str, request: Request, name: str = ""):
    body = await request.body()
    # Mocking successful upload
    return {"success": True, "message": "File uploaded successfully"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("src.surveys.server:app", host="localhost", port=4000, reload=True)

