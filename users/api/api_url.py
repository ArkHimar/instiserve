from django.urls import  path

from users.api import api_view






urlpatterns = [
    path('programmes', api_view.manage_programmes, name='programmes'),
    path('curriculum', api_view.ManageCurriculumApiView.as_view(), name='curriculum'),
    path('student', api_view.ManageStudentApiView.as_view(), name='student'),
    path('registration', api_view.ManageRegistrationApiView.as_view(), name='registration'),
    path('lecturer', api_view.ManageLecturerApiView.as_view(), name='lecturer'),
    path('course', api_view.ManageCourseApiView.as_view(), name='course'),
    path('course-list', api_view.lecturer_course_view, name='course-list'),
    path('approve-disapprove-user-courses-in-semester', api_view.approve_disapprove_user_courses_in_semester, name='approve-disapprove-user-courses-in-semester'),
    path('update-regs-with-score', api_view.update_regs_with_score, name='update-regs-with-score'),
    path('correct-grade', api_view.correct_grade, name='correct-grade'),
    path('get-lecturer-courses-in-semester', api_view.get_lecturer_courses_in_semester_for_approval, name='get-lecturer-courses-in-semester'),
    
    path('submit-score-mass', api_view.mass_submit_student_reg_score, name='submit-score-mass'),
    path('submit-score', api_view.submit_student_reg_score, name='submit-score'),


]