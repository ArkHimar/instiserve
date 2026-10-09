from django.urls import  path, include
from . import views



urlpatterns = [
    path('', views.index, name='index'),
    path('login', views.userlogin, name='userlogin'),
    # path('user/view-lecturer-roles', views.view_lecturer_roles_in_dpt, name='view_lecturer_roles'),
    path('logout', views.logoutUser, name='logoutUser'),
    path('otp', views.otp, name='otp'),
    path('semester-activation', views.semester_activation, name='semester_activation'),
    path('validateOtp', views.validateOtp, name='validateOtp'),
    path('user/dashboard', views.dashboard, name='dashboard'),
    path('get-print-result-view', views.get_print_result_view, name='get_print_result_view'),
    path('get-broadsheet-or-summary-for-print', views.get_broadsheet_or_summary_for_print, name='get_broadsheet_or_summary_for_print'),
    path('user-api/', include('users.api.api_url')),
    # path('to-pdf', views.render_to_pdf, name='render_to_pdf'),
    path('lecturer-page', views.lecturer_page, name='lecturer_page'),
    path('lecturer-course-page', views.lecturer_course_page, name='lecturer_course_page'),
    
    
    
    path('approved_coures', views.get_approved_courses, name='approved_courses'),
    path('pending_courses', views.get_pending_courses, name='pending_courses'),
    path('get_student_reg', views.get_student_reg, name='get_student_reg'),

    # path('user-api/', include('users.api.urls'))


]