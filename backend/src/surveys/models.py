from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Optional


@dataclass
class Question:
    id: str
    text: str
    question_type: str  # "text" or "choice"
    choices: Optional[List[str]] = None

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "Question":
        return cls(**data)


@dataclass
class Survey:
    title: str
    description: str
    questions: List[Question] = field(default_factory=list)

    def add_question(self, question: Question) -> None:
        self.questions.append(question)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "title": self.title,
            "description": self.description,
            "questions": [q.to_dict() for q in self.questions],
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "Survey":
        questions = [Question.from_dict(q) for q in data.get("questions", [])]
        return cls(
            title=data["title"],
            description=data["description"],
            questions=questions,
        )


@dataclass
class SurveyResponse:
    survey_title: str
    answers: Dict[str, Any] = field(default_factory=dict)  # question_id -> answer

    def add_answer(self, question_id: str, answer: Any) -> None:
        self.answers[question_id] = answer

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "SurveyResponse":
        return cls(
            survey_title=data["survey_title"],
            answers=data["answers"],
        )
