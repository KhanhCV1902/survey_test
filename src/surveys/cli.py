import json
import sys

from .models import Question, Survey, SurveyResponse


def create_sample_survey() -> Survey:
    """Creates a sample survey to demonstrate functionality."""
    survey = Survey(
        title="Customer Satisfaction Survey",
        description="Help us improve our service by answering a few questions.",
    )
    survey.add_question(
        Question(
            id="q1",
            text="How would you rate your overall experience? (1-5)",
            question_type="choice",
            choices=["1 (Poor)", "2", "3 (Average)", "4", "5 (Excellent)"],
        )
    )
    survey.add_question(
        Question(
            id="q2",
            text="What feature did you like the most?",
            question_type="text",
        )
    )
    survey.add_question(
        Question(
            id="q3",
            text="Would you recommend us to a friend?",
            question_type="choice",
            choices=["Yes", "No", "Maybe"],
        )
    )
    return survey


def conduct_survey(survey: Survey) -> SurveyResponse:
    """Runs the survey interactively in the command line."""
    print("=" * 60)
    print(f"SURVEY: {survey.title}")
    print(survey.description)
    print("=" * 60)

    response = SurveyResponse(survey_title=survey.title)

    for i, q in enumerate(survey.questions, 1):
        print(f"\nQuestion {i}: {q.text}")
        if q.question_type == "choice" and q.choices:
            for idx, choice in enumerate(q.choices, 1):
                print(f"  {idx}. {choice}")

            # Get choice input
            while True:
                try:
                    ans_idx = int(input("Your choice (number): ").strip())
                    if 1 <= ans_idx <= len(q.choices):
                        response.add_answer(q.id, q.choices[ans_idx - 1])
                        break
                    print(f"Please enter a number between 1 and {len(q.choices)}.")
                except ValueError:
                    print("Please enter a valid number.")
        else:
            # Get text input
            ans_text = input("Your answer: ").strip()
            while not ans_text:
                print("Answer cannot be empty.")
                ans_text = input("Your answer: ").strip()
            response.add_answer(q.id, ans_text)

    print("\nThank you for completing the survey!")
    return response


def run_cli() -> None:
    """Main CLI runner."""
    survey = create_sample_survey()
    try:
        response = conduct_survey(survey)
        print("\n" + "=" * 60)
        print("SUMMARY OF YOUR RESPONSE:")
        print(json.dumps(response.to_dict(), indent=2))
        print("=" * 60)
    except KeyboardInterrupt:
        print("\n\nSurvey aborted by user. Goodbye!")
        sys.exit(0)
