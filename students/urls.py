from django.urls import  path
from . import views



urlpatterns = [
    path('get-student-page', views.get_student_page, name='get-student-page'),
    path('get-registration-page', views.get_registration_page, name='get-registration-page'),
    path('get-courses-page', views.get_courses_page, name='get-courses-page'),
    path('get-curriculum-page', views.get_curriculum_page, name='get-curriculum-page'),
    path('download-csv-format-for-student', views.download_csv_format_for_student, name='download-csv-format-for-student'),
    path('download-csv-format-for-curriculum', views.download_csv_format_for_curriculum, name='download-csv-format-for-curriculum'),
    path('download-csv-format-for-course-reg', views.download_csv_format_for_course_reg, name='download-csv-format-for-course-reg'),
    path('download-csv-format-for-score-input', views.download_csv_format_for_score_input, name='download-csv-format-for-score-input'),
        path('download-csv-format-for-course', views.download_csv_format_for_course, name='download-csv-format-for-course'),
    path('download-csv-format-for-score-upload', views.download_csv_format_for_score_upload, name='download-csv-format-for-score-upload'),

]