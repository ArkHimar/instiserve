from django.shortcuts import render,redirect
from django.http import HttpResponse
from django.template import Template,Context
from django.db.models import Q,Prefetch,Subquery
from django.contrib.auth import authenticate, login, logout
from django.contrib import messages
from collections import Counter
from django.contrib.auth.decorators import login_required
from users.models import User
from base.models import Setting
from base.baseHelper import session_semester_config, session_semester_config_always
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from students.models import (Programme,Curriculum,Student,Registration,OutstandException,Faculty,Department,Course)
from io import BytesIO
from django.template.loader import get_template
# from xhtml2pdf import pisa
import io, csv, pandas as pd




@login_required(login_url='index')
def get_student_page(request):
    
    students = Student.objects.all()
    progs = Programme.objects.all()
    return render(request, 'students.html', {'students':students, 'stud_count':students.count, 'progs':progs})


@login_required(login_url='index')
def get_registration_page(request):
    registrations = Registration.objects.prefetch_related('matric_number_fk','last_updated_by').order_by('-id')
    settings = []
    _seen_sessions = set()
    for s in Setting.objects.all().order_by('-session'):
        if s.session not in _seen_sessions:
            _seen_sessions.add(s.session)
            settings.append(s)
    Unique_currs = [row['course_code'] for row in Curriculum.objects.all().values('course_code')]
    return render(request, 'registration.html', {'registrations':registrations[:1000], 'reg_count':registrations.count,
                                                  'settings':settings, 'Unique_currs':set(Unique_currs)})


@login_required(login_url='index')
def get_courses_page(request):
 
    courses = Course.objects.all()
    return render(request, 'course.html', {'courses':courses, 'course_count':courses.count})


@login_required(login_url='index')
def get_curriculum_page(request):
    currs = Curriculum.objects.all()
    progs = Programme.objects.all()
    return render(request, 'curriculum.html', {'currs':currs, 'curr_count':currs.count, 'progs':progs})



@login_required(login_url='index')
def download_csv_format_for_student(request):
 
     response = HttpResponse(content_type='text/csv')
     response['Content-Disposition'] = 'attachment; filename=" CSV_FORMAT_FOR_STUDENT_MASS_CREATION.csv"'
     writer = csv.writer(response)
     writer.writerow(['MATRIC_NUMBER', 'SURNAME', 'FIRSTNAME', 'OTHERNAME','LEVEL',
                      'STATUS (current or graduated)','EMAIL','PHONE','GENDER (M or F)','DATE OF BIRTH'
                      ])  
  
     return response


@login_required(login_url='index')
def download_csv_format_for_curriculum(request):
     response = HttpResponse(content_type='text/csv')
     response['Content-Disposition'] = 'attachment; filename=" CSV_FORMAT_FOR_CURRICULUM_MASS_CREATION.csv"'
     writer = csv.writer(response)
     writer.writerow(['COURSE_CODE', 'COURSE_TITLE', 'SEMESTER','UNIT','STATUS (C or E)', 'LEVEL'])  
     return response


@login_required(login_url='index')
def download_csv_format_for_course_reg(request):
     response = HttpResponse(content_type='text/csv')
     response['Content-Disposition'] = 'attachment; filename=" CSV_FORMAT_FOR_REGISTRATION_MASS_CREATION.csv"'
     writer = csv.writer(response)
     writer.writerow(['MATRIC_NUMBER', 'COURSE_CODE', 'SESSION','SEMESTER','STATUS (C or E)', 'UNIT', 'LEVEL'])  
     return response


@login_required(login_url='index')
def download_csv_format_for_score_input(request):
     response = HttpResponse(content_type='text/csv')
     response['Content-Disposition'] = 'attachment; filename=" CSV_FORMAT_FOR_MASS_SCORE_INPUT.csv"'
     writer = csv.writer(response)
     writer.writerow(['MATRIC_NUMBER', 'COURSE_CODE', 'SCORE'])  
     return response



@login_required(login_url='index')
def download_csv_format_for_course(request):
     response = HttpResponse(content_type='text/csv')
     response['Content-Disposition'] = 'attachment; filename=" CSV_FORMAT_FOR_MASS_COURSE.csv"'
     writer = csv.writer(response)
     writer.writerow(['COURSE CODE', 'COURSE TITLE', 'UNIT', 'STATUS (C/E)'])  
     return response


@login_required(login_url='index')
def download_csv_format_for_score_upload(request):
     response = HttpResponse(content_type='text/csv')
     response['Content-Disposition'] = 'attachment; filename=" download_csv_format_for_score_upload.csv"'
     writer = csv.writer(response)
     writer.writerow(['MATRIC NUMBER', 'SCORE'])  
     return response
