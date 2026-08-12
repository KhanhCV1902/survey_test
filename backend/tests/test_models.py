from surveys.models import Question, Survey, SurveyResponse


def test_question_creation():
    q = Question(
        id="q1",
        text="Do you like Python?",
        question_type="choice",
        choices=["Yes", "No"],
    )
    assert q.id == "q1"
    assert q.text == "Do you like Python?"
    assert q.question_type == "choice"
    assert q.choices == ["Yes", "No"]


def test_question_serialization():
    q = Question(
        id="q1",
        text="Do you like Python?",
        question_type="choice",
        choices=["Yes", "No"],
    )
    data = q.to_dict()
    assert data["id"] == "q1"
    assert data["choices"] == ["Yes", "No"]

    q2 = Question.from_dict(data)
    assert q2.id == q.id
    assert q2.choices == q.choices


def test_survey_creation():
    survey = Survey(title="Test Survey", description="A survey for testing")
    q = Question(
        id="q1",
        text="Do you like Python?",
        question_type="choice",
        choices=["Yes", "No"],
    )
    survey.add_question(q)

    assert len(survey.questions) == 1
    assert survey.questions[0].id == "q1"


def test_survey_serialization():
    survey = Survey(title="Test Survey", description="A survey for testing")
    q = Question(
        id="q1",
        text="Do you like Python?",
        question_type="choice",
        choices=["Yes", "No"],
    )
    survey.add_question(q)

    data = survey.to_dict()
    assert data["title"] == "Test Survey"
    assert len(data["questions"]) == 1

    survey2 = Survey.from_dict(data)
    assert survey2.title == survey.title
    assert len(survey2.questions) == 1
    assert survey2.questions[0].id == "q1"


def test_survey_response():
    response = SurveyResponse(survey_title="Test Survey")
    response.add_answer("q1", "Yes")

    assert response.answers["q1"] == "Yes"

    data = response.to_dict()
    assert data["survey_title"] == "Test Survey"
    assert data["answers"]["q1"] == "Yes"

    response2 = SurveyResponse.from_dict(data)
    assert response2.survey_title == response.survey_title
    assert response2.answers["q1"] == "Yes"
