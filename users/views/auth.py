from django.http import HttpResponse, JsonResponse, HttpResponseRedirect
from django.template import  Context
from django.shortcuts import redirect, render
from django.contrib.auth.decorators import login_required
from django.views.decorators.cache import cache_control
from django.db.models import Q
from django.utils import timezone
from django.contrib.auth import authenticate, login, logout
from django.contrib import messages
from users.models import User,LecturerCourse
import json, os, re,random,string
from django.forms.models import model_to_dict
from students.models import (Curriculum,Student,Registration,Programme,Department,Course)
from base.baseHelper import session_semester_config
from collections import Counter
from rest_framework import status, generics

from django.db import connection
from django.core.mail import send_mail
from django.conf import settings





# Create your views here.
def unique_user_otp_generator(len):
   try:
     while True:
        otp_rand = "".join(random.choice(string.digits) for x in range(len))
        if(User.objects.filter(otp=otp_rand).exists()):
            continue
        else:
            return otp_rand
   except :
        messages.error("Issue generating unique OTP")
        return redirect('index')

#
def index(request):
    # latest_record = Registration.objects.all().order_by('id').last()
    # table_name = "registrations"
    # sequence_name = f"{table_name}_id_seq"
    # with connection.cursor() as cursor:
    #     cursor.execute(f"ALTER SEQUENCE {sequence_name} RESTART WITH {latest_record.id +1};")
   
    if request.user.is_authenticated:
            return redirect('dashboard')
    return render(request, 'user/login.html')


def userlogin(request):
    if request.user.is_authenticated:
            return redirect('dashboard')
    if request.method == "GET":
        return render(request, 'user/login.html')
    # try:
    if session_semester_config() is not None:
        if not session_semester_config().semester_is_open:
            return JsonResponse({'data':'','status':'Failed','message':f'{session_semester_config().semester_name} {session_semester_config().session} ACADEMIC SESSION is closed'}, safe=False)
        email = request.POST.get('username').lower()
        password = request.POST.get('password')
        user = User.objects.filter(email=email).first()
        if user is not None: 
                # Note: the next 4 line is temporary just to bypass the semester activate process
                user.is_active=True
                user.semester_session = session_semester_config()
                user.otp=unique_user_otp_generator(6) 
                user.save()
                
                if user.is_active is False  and user.otp is not None and user.check_semester_session_id is False:
                    return JsonResponse({'url':'otp_sent','data':'','status':'success','message':f"..Kindly activate your account for {session_semester_config().semester_name} {session_semester_config().session} academic session"}, safe=False, status=status.HTTP_200_OK)
                elif user.semester_session == session_semester_config():
                    auth = authenticate(request, email=email, password=password)
                    if auth is not None:
                        login(request,auth)
                        # if  f'{session_semester_config().id}' not in user.role.keys():
                        #     user.role[session_semester_config().id] = []
                        #     user.save()
                        request.session['settings'] = model_to_dict(session_semester_config())
                        # # Lecturer courses for this semester
                        # request.session['pendCourses'] = LecturerCourse.objects.filter(Q(lecturer=request.user) & Q(status='PENDING')).count()
                        # request.session['appCourses'] = LecturerCourse.objects.filter(Q(lecturer=request.user) & Q(status='APPROVED')).count()
                        
                        return JsonResponse({'data':'','status':'success','message':'Login successful!'}, safe=False, status=status.HTTP_200_OK)
                    
                    else:
                        return JsonResponse({'data':'','status':'Failed','message':'Invalid username/password (or inactive account)'}, safe=False, status=status.HTTP_400_BAD_REQUEST)
                else:
                    return JsonResponse({'url':'otp','data':'','status':'success','message':f"Kindly activate your account for {session_semester_config().semester_name} {session_semester_config().session} academic session..."}, safe=False, status=status.HTTP_200_OK)

                    # messages.error(request, )
                    # user.otp = unique_user_otp_generator(6)
                    # user.save()
                    # if check_network():
                    #     helpers.semester_activation_email(user)
                    #     return JsonResponse({'url':'otp','data':'','status':'success','message':f"Kindly activate your account for {session_semester_config().semester_name} {session_semester_config().session} academic session"}, safe=False, status=status.HTTP_200_OK)
                    # else:
                    #     return JsonResponse({'url':'otp','data':'','status':'success','message':"No internet available to send you OTP, kindly connect to one"}, safe=False, status=status.HTTP_200_OK)
                    # return redirect('semester_activation')
                    # return JsonResponse({'url':'otp','data':'','status':'success','message':f"Kindly activate your account for {session_semester_config().semester_name} {session_semester_config().session} academic session"}, safe=False, status=status.HTTP_200_OK)
        else:

            return JsonResponse({'data':'','status':'Failed','message':'Wrong staff email supplied'}, safe=False, status=status.HTTP_400_BAD_REQUEST)

            # staff = Staff.objects.filter(email=email).first()
            # if staff is not None:
            #     save_user = User.objects.create_user(email = email, password =password,is_active = False,otp=unique_user_otp_generator(6))
            #     save_user.save()
            #     if check_network():
            #         helpers.send_email(save_user)
            #         return JsonResponse({'url':'otp','data':'','status':'success','message':f"Kindly activate your account for {session_semester_config().semester_name} {session_semester_config().session} academic session"}, safe=False, status=status.HTTP_200_OK)
            #         # helpers.semester_activation_email(user)
            #     else:
            #         return JsonResponse({'url':'otp','data':'','status':'success','message':"No internet available to send you OTP, kindly connect to one"}, safe=False, status=status.HTTP_200_OK)
            #     # return redirect('otp')
            #     return JsonResponse({'url':'otp','data':'','status':'success','message':f"Kindly activate your account for {session_semester_config().semester_name} {session_semester_config()} academic session"}, safe=False, status=status.HTTP_200_OK)

            # else:
            #     return JsonResponse({'data':'','status':'Failed','message':'Wrong staff email supplied'}, safe=False, status=status.HTTP_400_BAD_REQUEST)

    else:
        return JsonResponse({'data':'','status':'Failed','message': "No active session/semester, contact Admin"}, safe=False, status=status.HTTP_400_BAD_REQUEST)

            
    # except:
    #     return JsonResponse({'data':'','status':'Failed','message': "User does not exist (catch)"}, safe=False, status=status.HTTP_400_BAD_REQUEST)




@cache_control(no_cache=True, must_revalidate=True, no_store=True)
@login_required(login_url='index')
def dashboard(request):
    context = {'prog':Programme.objects.all(), 'activeSession':session_semester_config().session}
    return render(request, 'user/dashboard.html', context)



def logoutUser(request):
    if 'pendCourses' in request.session:
        del request.session['pendCourses']
    if 'appCourses' in request.session:
        del request.session['appCourses']
    logout(request)
    return redirect('index')


def forgotPasswordPage(request):
    context = {}
    return render(request, 'user/forgot.html', context)



def otp(request):
    return render(request, 'user/otp.html')


def semester_activation(request):
    return render(request, 'user/semester_activation.html')
    

def validateOtp(request):
    get_user_giving_otp = User.objects.filter(otp=request.POST.get('otp')).first()
    if get_user_giving_otp is not None:
        User.objects.filter(otp=request.POST.get('otp')).update(is_active=True, semester_session = session_semester_config() )
        messages.error(request, 'Your accout is successfully activated')
        return redirect('index')
    else :
        messages.error(request, 'Invalid six digit OTP supplied')
        return redirect(request.META.get('HTTP_REFERER'))
    return render(request, 'user/otp.html')




def lecturer_page(request): 
    programmes = Programme.objects.all()
    departments = Department.objects.all()
    lecturers = User.objects.filter(role='LECTURER')
    return render(request, 'user/lecturers.html', {'progs':programmes, 'dpts':departments, 'lecturers':lecturers, 
                            'lect_count':lecturers.count()})


@cache_control(no_cache=True, must_revalidate=True, no_store=True)
@login_required(login_url='index')
def lecturer_course_page(request):
    
    curr_semester = session_semester_config()
    lec_course = []
    _seen_lecturers = set()
    for lc in LecturerCourse.objects.select_related('lecturer','settings').filter(settings=curr_semester.id).order_by('lecturer__email'):
        if lc.lecturer_id not in _seen_lecturers:
            _seen_lecturers.add(lc.lecturer_id)
            lec_course.append(lc)
    return render(request, 'user/lecturer_courses_in_dpt_in_semester.html', context={'roles':lec_course})





@login_required(login_url='index')
def get_pending_courses (request):
    unique_courses = []
    used_course_code = []
    p_courses_lec = LecturerCourse.objects.filter(Q(lecturer=request.user)  & Q(status='PENDING') & Q(settings=session_semester_config())) 
    for curr in p_courses_lec:
        course = Course.objects.filter(course_code=curr.course_code).first()
        if course is not None:
            if course.course_code not in used_course_code:
                unique_courses.append(course)
                used_course_code.append(course.course_code )
    context = {'p_courses_lec':unique_courses, 'count':p_courses_lec.count()}
    return render(request, 'course/lec_pending_courses.html',context)



@login_required(login_url='index')
def get_approved_courses (request):
    unique_courses = []
    used_course_code = []
    p_courses_lec = LecturerCourse.objects.filter(Q(lecturer=request.user)  & Q(status='APPROVED') & Q(settings=session_semester_config())) 
    for curr in p_courses_lec:
        course = Course.objects.filter(course_code=curr.course_code).first()
        if course is not None:
            if course.course_code not in used_course_code:
                unique_courses.append(course)
                used_course_code.append(course.course_code )
    context = {'p_courses_lec':unique_courses, 'count':p_courses_lec.count()}
    return render(request, 'course/lec_approved_courses.html',context)



@login_required(login_url='index')
def get_student_reg(request):
   
    if 'course_code' in request.POST and request.POST['course_code']:
        settings = session_semester_config()
        regs = Registration.objects.filter( Q(course_code=request.POST.get('course_code')) &
         Q(semester=settings.semester_code) & Q(session_id=settings.session))
        
        context = {'regs':regs, 'count':regs.count(), 'course':request.POST.get('course_code')}
        return render(request, 'course/result_reg.html', context)
    else :
        return HttpResponseRedirect(request.META.get('HTTP_REFERER', 'approved_coures'))








 
