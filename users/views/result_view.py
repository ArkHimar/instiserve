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
from students.models import (Programme,Curriculum,Course,Student,Registration,OutstandException,Faculty,Department)
from io import BytesIO
from django.template.loader import get_template
# from xhtml2pdf import pisa
import io, csv, pandas as pd



@login_required(login_url='index')
def get_print_result_view(request):
  
    seen_sessions = set()
    sessions = []
    for s in Setting.objects.all().order_by('-session'):
        if s.session not in seen_sessions:
            seen_sessions.add(s.session)
            sessions.append(s)
    programmes = Programme.objects.all().order_by('programme_code')
    # if request.user.programme:
    #     programmes = request.user.programme.split(',')
        
    return render(request, 'result/printResults.html',{'sessions':sessions, 'programmes':programmes})




def return_matric_number():
    return []


def format_level_supplied(param):
    new_level = param
    if param.endswith('+') or param.endswith('F'):
        new_level = param[:-1]
    return int(new_level)

def validate_request_parama(request):
    # if request.POST['summary'] and request.POST['group'] and request.POST['level'] and request.POST['session'] and request.POST['semester']:
    if request.method == 'GET':
        return False
    return True


def get_broadsheet_or_summary_for_print(request):
    
    if validate_request_parama(request):
       
        get_programme = Programme.objects.get(id = request.POST.get('programme'))
        session_list = [request.POST.get('session')]
        val1 = request.POST['session'].split('/')
        current_session = session_semester_config().session.split('/')
        prev_level = abs(int(str(int(current_session[1]) - int(val1[1]))+'00') - int(format_level_supplied(request.POST.get('level'))))
        prev_session = f'{str(int(val1[0])-1)}/{str(int(val1[1])-1)}'
        
        if request.POST['to_print'].upper() == 'SUMMARY':
            cur_result = [{'matric_number':row.matric_number,
            'surname':row.surname, 'firstname':row.firstname,'othername':row.othername,'prog':row.programme,'sub':row.reg_student_related.all()} 
                for row in Student.objects.prefetch_related(Prefetch('reg_student_related'
            ,queryset=Registration.objects.filter(session_id=request.POST.get('session'), deleted='N', semester=request.POST.get('semester')))
            ).filter(programme=get_programme,
            current_level=request.POST.get('level'),status=request.POST.get('group').upper()).order_by('matric_number')
            if row.reg_student_related.all().count()>0]
           
            cur_prev_result = [{'matric_number':row.matric_number,
            'surname':row.surname, 'firstname':row.firstname,'othername':row.othername,'prog':row.programme,'sub':row.reg_student_related.all()} 
                for row in Student.objects.prefetch_related(Prefetch('reg_student_related'
            ,queryset=Registration.objects.filter(session_id__lte=request.POST.get('session'), deleted='N'))
            ).filter(programme=get_programme,
            current_level=request.POST.get('level'),status=request.POST.get('group').upper(),
            matric_number__in=[mats['matric_number'] for mats in cur_result]).order_by('matric_number')
            if row.reg_student_related.all().count()>0]
        
            courses_from_reg = Registration.objects.filter(session_id__lte=request.POST.get('session'), deleted='N', status = 'C',
            matric_number_fk__in=[mats['matric_number'] for mats in cur_result]).values('matric_number_fk',
            'course_code','score','status','grade')

            out_excep = [{'mat':el.matric_number_fk.matric_number,'course_code':el.course_code} for el in OutstandException.objects.filter(deleted='N')]
            
            courses_from_curr = Curriculum.objects.filter(programme=get_programme,status ='C',
                                                       level__lte= prev_level).values('course_code')
        #    if request.POST.get('level') in ['400','400+', '500', '500+']:
            if request.POST.get('semester') == '1' and request.POST.get('level') not in ['400+', '500+']:
                        subquery = Curriculum.objects.filter(programme=get_programme,status ='C',
                                                        level= prev_level,semester='2')
                        courses_from_curr = courses_from_curr.exclude(course_code__in=Subquery(subquery.values('course_code')))

            list_all_course_code_and_equivalence = []
           
            return render(request, 'user/master_sheet_summary.html', context={'data':get_summary_table_2(cur_prev_result,courses_from_reg,courses_from_curr,prev_level,list_all_course_code_and_equivalence,request,out_excep,get_programme)})
        
       
       
        elif request.POST['to_print'].upper() == 'FIRST_CLASS':

            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename=" FIRST_CLASS.csv"'
            writer = csv.writer(response)
            writer.writerow(['MATRIC_NUMBER','SURNAME',"OTSHERNAME",'DATE_OF_BIRTH','programme','level', 'CTNUR','CTNUP','CTCP','CGPA'])  # Write header row

            cur_result = [{'matric_number':row.matric_number,'surname':row.surname, 'firstname':row.firstname,'othername':row.othername,
                           'birth_date':row.birth_date,'level':row.current_level,'prog':row.programme,
                'sub':row.reg_student_related.all()} 
                for row in Student.objects.prefetch_related(Prefetch('reg_student_related'
            ,queryset=Registration.objects.filter(session_id=request.POST.get('session'), deleted='N'))
            ).filter(
            status=request.POST.get('group').upper()).order_by('matric_number')
            if row.reg_student_related.all().count()>0]
        
            cur_prev_result = [{'matric_number':row.matric_number,
            'surname':row.surname, 'firstname':row.firstname,'othername':row.othername,'birth_date':row.birth_date,'level':row.current_level,'prog':row.programme,
            'sub':row.reg_student_related.all()} 
                for row in Student.objects.prefetch_related(Prefetch('reg_student_related'
            ,queryset=Registration.objects.filter(session_id__lte=request.POST.get('session'), deleted='N'))
            ).filter(status=request.POST.get('group').upper(),
            matric_number__in=[mats['matric_number'] for mats in cur_result]).order_by('matric_number')
            if row.reg_student_related.all().count()>0]
        

            courses_from_reg = Registration.objects.filter(session_id__lte=request.POST.get('session'), deleted='N', status = 'C',
            matric_number_fk__in=[mats['matric_number'] for mats in cur_result]).values('matric_number_fk',
            'course_code','score','status','grade')
       
            out_excep = [{'mat':el.matric_number,'course_code':el.course_code} for el in OutstandException.objects.filter(deleted='N')]
            

            courses_from_curr = Curriculum.objects.filter(programme=get_programme,status ='C',
                                                       level__lte= prev_level).values('course_code')
        
            list_all_course_code_and_equivalence = []
            class_performance_summary_dic =[]
            othername = ''
            for stud in cur_prev_result:
                if float(prepare_summary_for_fyb(stud["sub"].all(), request)["cgpa"]) < 4.50:
                    continue
                courses_from_curr = Curriculum.objects.filter(status ='C',programme=stud['prog'], level__lte= stud['level']).values('course_code')
                # courses_from_curr.filter(programme=stud['prog'], course_reg_level__lte= stud['level'])
                oustd_courses = ''
                oustd = get_stud_oustanding_2(stud, courses_from_reg, courses_from_curr,list_all_course_code_and_equivalence, request,out_excep,class_performance_summary_dic)[2][1]
                if len(oustd)>0:
                     for ind,cor in  enumerate(oustd, start=1):
                        oustd_courses += cor
                        if ind != len(oustd):
                            oustd_courses += ' , '
                if stud['othername'] is not None:
                    othername = stud['othername']
                writer.writerow([ stud["matric_number"], stud["surname"], stud["firstname"],othername,stud["birth_date"],stud["prog"],stud["level"],
                                  prepare_summary_for_fyb(stud["sub"].all(), request)["ctnur"],
                                  prepare_summary_for_fyb(stud["sub"].all(), request)["ctnup"],
                                  prepare_summary_for_fyb(stud["sub"].all(), request)["ctcp"],
                                  prepare_summary_for_fyb(stud["sub"].all(), request)["cgpa"],
                                  get_stud_oustanding_2(stud, courses_from_reg, courses_from_curr,list_all_course_code_and_equivalence, request,out_excep,class_performance_summary_dic)[0],
                                    oustd_courses
                                    ])  # Write data row
  
     
            return response
            # FIRST CLASS ENDS HERE

        elif request.POST['to_print'].upper() == 'LIST_BEST_STUDENT_PER_FACULTY':

            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename=" LIST_BEST_STUDENT_PER_FACULTY.csv"'
            writer = csv.writer(response)
            writer.writerow(['MATRIC_NUMBER','SURNAME',"OTSHERNAME",'DATE_OF_BIRTH','programme','level', 'CTNUR','CTNUP','CTCP','CGPA'])  # Write header row

            faculty = Faculty.objects.get(id=4)
            dpt_id = [dpt.id for dpt in Department.objects.filter(faculty = faculty.id)]
            prog__code_id = [prog.programme_code for prog in Programme.objects.filter(department__in=dpt_id)]

            cur_prev_result = [{'matric_number':row.matric_number,
            'surname':row.surname, 'firstname':row.firstname,
            'othername':row.othername,'birth_date':row.birth_date,'level':row.current_level,'prog':row.programme,
            'sub':row.reg_student_related.all()} 
                for row in Student.objects.prefetch_related(Prefetch('reg_student_related'
            ,queryset=Registration.objects.filter(session_id__lte=request.POST.get('session'), deleted='N'))
            ).filter(status=request.POST.get('group').upper(),current_level=request.POST.get('level'),
            programme__in=prog__code_id).order_by('matric_number')
            if row.reg_student_related.all().count()>0]
        

            courses_from_reg = Registration.objects.filter(session_id__lte=request.POST.get('session'), deleted='N', status = 'C',
            matric_number_fk__in=[mats['matric_number'] for mats in cur_prev_result]).values('matric_number_fk',
            'course_code','score','status','grade')
       
            out_excep = [{'mat':el.matric_number,'course_code':el.course_code} for el in OutstandException.objects.filter(deleted='N')]
            

            courses_from_curr = Curriculum.objects.filter(programme=get_programme,status ='C',
                                                       level__lte= prev_level).values('course_code')
        
            list_all_course_code_and_equivalence = []
            class_performance_summary_dic =[]
            for stud in cur_prev_result:
                  
                writer.writerow([ stud["matric_number"], stud["surname"], stud["firstname"],stud["birth_date"],stud["prog"],stud["level"],
                                  prepare_summary_for_fyb(stud["sub"].all(), request)["ctnur"],
                                  prepare_summary_for_fyb(stud["sub"].all(), request)["ctnup"],
                                  prepare_summary_for_fyb(stud["sub"].all(), request)["ctcp"],
                                  prepare_summary_for_fyb(stud["sub"].all(), request)["cgpa"],
                                    ])  # Write data row
  
            # print(type(writer))
            # for row in sorted(writer.writerow, key=lambda row: row[9]):
            #     writer.writerow(row)
            return response
        
            # LIST BEST STUDENT PER FACULTY ENDS HERE 
        
        elif request.POST['to_print'].upper() == 'BROADSHEET':
               stud_reg = [{'matric_number':row.matric_number,
                'surname':row.surname, 'firstname':row.firstname,'othername':row.othername,'sub':row.reg_student_related.all()} 
                    for row in Student.objects.prefetch_related(Prefetch('reg_student_related'
                ,queryset=Registration.objects.filter(session_id=request.POST.get('session'), semester=request.POST.get('semester'), deleted='N')
                )).filter(programme=get_programme,current_level=request.POST.get('level'),
                status=request.POST.get('group').upper()).order_by('matric_number')
                if row.reg_student_related.all().count()>0]
                
               unique_courses = list(Registration.objects.filter(session_id=request.POST.get('session'), deleted='N', semester=request.POST.get('semester'),
                matric_number_fk__in=[mats['matric_number'] for mats in stud_reg]).values('course_code',
                'unit','status').distinct())
               unique_courses = get_formatted_header_query(unique_courses)
               seen_course_codes = set()
               course_desc = []
               for course in Course.objects.filter(course_code__in=[el['course_code'] for el in unique_courses]).order_by('course_code'):
                   if course.course_code not in seen_course_codes:
                       seen_course_codes.add(course.course_code)
                       course_desc.append({'course_code':course.course_code, 'course_title':course.course_title})
               
                
               return render(request, 'user/master_sheet.html', context={'data':get_broadsheet_table(stud_reg, unique_courses, course_desc,prev_level, request,get_programme)})

        else:
            messages.error(request, 'Unknown "type to print" selected')
            return redirect('get_print_result_view')
    else:
        messages.error(request, 'Error in paramter supplied')
        return redirect('get_print_result_view')



def prepare_get_values_for_summary_sheet_2(subjects,courses_from_reg, courses_from_curr,list_all_course_code_and_equivalence,request,stud,class_performance_summary_dic,out_excep,list_for_all_outstanding_courses_for_separate_printing):
    t_str = ''
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_prev_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))) + """</td> """
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_prev_ctnup(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))) + """</td> """
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_prev_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))) + """</td> """
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_prev_cgpa(get_prev_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')), get_prev_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')))) + """</td> """
    
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_cur_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))) + """</td> """
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_cur_ctnup(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))) + """</td> """
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_cur_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))) + """</td> """
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_cur_gpa( get_cur_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')), get_cur_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')) ) ) + """</td> """
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+str(get_stud_oustanding_2(stud, courses_from_reg, courses_from_curr,list_all_course_code_and_equivalence, request,out_excep,class_performance_summary_dic)[0]) +"""</td>"""
    
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(format_for_str_issue(get_prev_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')), get_cur_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')))) + """</td> """
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str( format_for_str_issue(get_prev_ctnup(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')) , get_cur_ctnup(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')))) + """</td> """
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str( format_for_str_issue(get_prev_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')) , get_cur_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')))) + """</td> """
    t_str +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_cgpa(
        get_prev_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
        get_prev_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
        get_cur_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
        get_cur_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))
    )) + """</td> """
    #  /* Set the maximum width for the table cells */
    # 
    

    t_str +="""<td id="outstanding" style="max-width: 20px;word-wrap: break-word;">"""+str(get_stud_oustanding_2(stud, courses_from_reg, courses_from_curr,list_all_course_code_and_equivalence, request,out_excep,class_performance_summary_dic)[1]) +"""</td>"""
    
    if request.POST.get('level') in ['400','400+', '500', '500+']:
        if request.POST.get('level').endswith('+') or (request.POST.get('level').endswith('+') is False and request.POST.get('semester') =='2'):
           get_acad_status(get_cgpa(
            get_prev_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_prev_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_cur_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_cur_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))
        ),class_performance_summary_dic,request)
           if request.POST.get('programme') in ["BDG","CHE","CPE","CVE","EEE","ESM","LAW","MEE","MLS","NUR","PHT","QSV","SGI","URP"]:
               t_str +="""<td   style="text-align: left;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+str(get_acad_status(get_cgpa(
            get_prev_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_prev_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_cur_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_cur_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))
            ),class_performance_summary_dic,request))+"""</td>"""
           else: 
                if get_stud_oustanding_2(stud, courses_from_reg, courses_from_curr,list_all_course_code_and_equivalence, request,out_excep,class_performance_summary_dic)[0]>0:
                    t_str +="""<td   style="text-align: left;width:2px;height: 20px;padding:0px 0px 
                    0px 0px;overflow:hidden;white-space:nowrap;">Not Graduating</td>"""
                else:
                    t_str +="""<td   style="text-align: left;width:2px;height: 20px;padding:0px 0px 
                    0px 0px;overflow:hidden;white-space:nowrap;">Graduating</td>"""
        else:
            t_str +="""<td   style="text-align: left;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+str(get_acad_status(get_cgpa(
            get_prev_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_prev_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_cur_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_cur_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))
        ),class_performance_summary_dic,request))+"""</td>"""
        
    else:
        t_str +="""<td   style="text-align: left;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+str(get_acad_status(get_cgpa(
            get_prev_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_prev_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_cur_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
            get_cur_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))
        ),class_performance_summary_dic,request))+"""</td>"""
        
    if get_stud_oustanding_2(stud, courses_from_reg, courses_from_curr,list_all_course_code_and_equivalence, request,out_excep,class_performance_summary_dic)[0]>0:
        class_performance_summary_dic['non_grad'] = int(class_performance_summary_dic['non_grad']+1)
    
    list_for_all_outstanding_courses_for_separate_printing.append(get_stud_oustanding_2(stud, courses_from_reg, courses_from_curr,list_all_course_code_and_equivalence, request,out_excep,class_performance_summary_dic)[2])
    return t_str


def prepare_summary_for_fyb(subjects,request):
    
    cgpa = get_cgpa(
        get_prev_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
        get_prev_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
        get_cur_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')),
        get_cur_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))
    )
    ctnur = int(get_prev_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))) + int(get_cur_ctnur(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')))
    ctcp = int(get_prev_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))) + int(get_cur_ctcp(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')))
    ctnup = int(get_cur_ctnup(subjects, session=request.POST.get('session'),semester=request.POST.get('semester'))) + int(get_prev_ctnup(subjects, session=request.POST.get('session'),semester=request.POST.get('semester')))
    return {'cgpa':str(cgpa), 'ctnur':str(ctnur), 'ctcp':str(ctcp), 'ctnup':str(ctnup)}



def get_prev_cgpa(get_prev_ctnur,get_prev_ctcp):
    if get_prev_ctnur != 0 and not isinstance(get_prev_ctnur, str) and not isinstance(get_prev_ctcp, str):
        # return round(int(get_prev_ctcp)/int(get_prev_ctnur),2)
        result = Decimal(get_prev_ctcp)/Decimal(get_prev_ctnur)
        return result.quantize(Decimal("0.00"),rounding=ROUND_HALF_UP)
    return '0'

def get_cur_gpa(get_cur_ctnur,get_cur_ctcp):
    if get_cur_ctnur != 0 and not isinstance(get_cur_ctnur, str) and not isinstance(get_cur_ctcp, str):
        # return round(int(get_cur_ctcp)/int(get_cur_ctnur),2)
        result = Decimal(get_cur_ctcp)/Decimal(get_cur_ctnur)
        return result.quantize(Decimal("0.00"),rounding=ROUND_HALF_UP)
    return '0'

def get_cgpa(get_prev_ctnur,get_prev_ctcp,get_cur_ctnur,get_cur_ctcp):
    divisor = 0
    # student has both the 2 previous and the 2 current params
    if not isinstance(get_prev_ctnur, str) and not isinstance(get_cur_ctnur, str) and not isinstance(get_prev_ctcp, str)and not isinstance(get_cur_ctcp, str):
        divisor = get_prev_ctnur + get_cur_ctnur
        if divisor != 0 :
            # return round((int(get_prev_ctcp)+ int(get_cur_ctcp))/int(divisor),2)
            result = Decimal(int(get_prev_ctcp)+int(get_cur_ctcp))/Decimal(int(divisor))
            return result.quantize(Decimal("0.00"),rounding=ROUND_HALF_UP)
    # student has only the two current params
    elif isinstance(get_prev_ctnur, str)  and isinstance(get_prev_ctcp, str) and not isinstance(get_cur_ctnur, str) and not isinstance(get_cur_ctcp, str):
        divisor = get_cur_ctnur
        if divisor !=0:
            # return round(int(get_cur_ctcp)/int(divisor),2)
            result = Decimal(int(get_cur_ctcp))/Decimal(int(divisor))
            return result.quantize(Decimal("0.00"),rounding=ROUND_HALF_UP)
    # student has only the 2 params from the previous (i.e get_prev_ctnur and get_prev_ctcp)
    elif not isinstance(get_prev_ctnur, str)  and not isinstance(get_prev_ctcp, str) and  isinstance(get_cur_ctnur, str) and  isinstance(get_cur_ctcp, str):
        divisor = get_prev_ctnur
        if divisor !=0:
            # return round(int(get_prev_ctcp)/int(divisor),2)
            result = Decimal(int(get_prev_ctcp))/Decimal(int(divisor))
            return result.quantize(Decimal("0.00"),rounding=ROUND_HALF_UP)
    # student has only the 3 params, 2 from the previous and get_cur_ctnur t (i.e get_prev_ctnur and get_prev_ctcp)
    elif not isinstance(get_prev_ctnur, str)  and not isinstance(get_prev_ctcp, str) and not isinstance(get_cur_ctnur, str) and  isinstance(get_cur_ctcp, str):
        divisor = (int(get_prev_ctnur) + int(get_cur_ctnur))
        if divisor !=0:
            # return round(int(get_prev_ctcp)/int(divisor),2)
            result = Decimal(int(get_prev_ctcp))/Decimal(int(divisor))
            return result.quantize(Decimal("0.00"),rounding=ROUND_HALF_UP)
    # student has only 1 param from the current (i.e get_cur_ctnur)
    elif isinstance(get_prev_ctnur, str)  and isinstance(get_prev_ctcp, str) and not isinstance(get_cur_ctnur, str) and  isinstance(get_cur_ctcp, str):
        divisor = (int(get_prev_ctnur) + int(get_cur_ctnur))
        if divisor !=0:
            # return round(int(get_prev_ctcp)/int(divisor),2)
                result = Decimal(int(get_prev_ctcp))/Decimal(int(divisor))
                return result.quantize(Decimal("0.00"),rounding=ROUND_HALF_UP)
    else:
        return '0.00'


def format_for_str_issue(para1, para2):
    var1 = 0 if isinstance(para1, str) else para1
    var2 = 0 if isinstance(para2, str) else para2
    return int(var1) + int(var2)

def get_prev_ctcp(courses,session, semester):
    prev_ctcp = 0
    for row in courses:
        if  row.session_id < session and row.score != -1:
            prev_ctcp += int(row.unit) * int(get_point_from_score(row.score))
    if semester == '2':
        for row in courses:
            if  row.session_id == session and row.semester == '1' and row.score != -1:
                prev_ctcp += int(row.unit) * int(get_point_from_score(row.score))
    if prev_ctcp > 0:
        return prev_ctcp
    else: 
        return '0'

def get_cur_ctcp(courses,session,semester):
    prev_ctcp = 0
    for row in courses:
        if  row.session_id == session and row.semester == semester:
            prev_ctcp += int(row.unit) * int(get_point_from_score(row.score))
    if prev_ctcp > 0:
        return prev_ctcp
    else: 
        return '0'

def get_point_from_score(score):
  if score >= 70 :
    return 5
  elif  score >= 60 and score < 70 :
    return 4  
  elif score >= 50 and score < 60 :
    return 3
  elif  score >= 45 and score < 50 :
    return 2
  elif  score >= 40 and score < 45 :
    return 1
  elif  score < 40 :
    return 0



def get_prev_ctnup(courses,session, semester):
    prev_ctnup = 0
    for row in courses:
        if row.score >= 40 and row.session_id < session:
            prev_ctnup += int(row.unit)
    if semester == '2':
        for row in courses:
            if row.score >= 40 and row.session_id == session and row.semester == '1':
                prev_ctnup += int(row.unit)
    if prev_ctnup > 0:
        return prev_ctnup
    else: 
        return '0'

def get_cur_ctnup(courses,session, semester):
    prev_ctnup = 0
    for row in courses:
        if row.score >= 40 and row.session_id == session and row.semester == semester:
            prev_ctnup += int(row.unit)
    if prev_ctnup > 0:
        return prev_ctnup
    else: 
        return '0'

def get_prev_ctnur(courses, session, semester):
    prev_ctnur = 0
    for row in courses:
        if row.session_id < session and row.score != -1:
            prev_ctnur += int(row.unit)
    if semester == '2':
         for row in courses:
            if row.session_id == session and row.semester=='1' and row.score != -1:
                prev_ctnur += int(row.unit)
    if prev_ctnur > 0:
        return prev_ctnur
    else: 
        return '0'

def get_cur_ctnur(courses, session, semester):
    prev_ctnur = 0
    for row in courses:
        if row.session_id == session and row.semester == semester:
            prev_ctnur += int(row.unit)
    if prev_ctnur > 0:
        return prev_ctnur
    else: 
        return '0'

def get_acad_status(cgpa,class_performance_summary_dic,request):
    if isinstance(cgpa, str):
            return '0'
    cgpa = round(cgpa,2)
    if request.POST.get('level') in ['400','400+', '500', '500+']:
        if request.POST.get('level').endswith('+') or (request.POST.get('level').endswith('+') is False and request.POST.get('semester') =='2'):
            if cgpa >= 4.50:
                class_performance_summary_dic['first_class'] = int(class_performance_summary_dic['first_class']+1)
                return 'GSD (Excellent)'
            elif  cgpa >= 3.50 and cgpa <= 4.49:
                class_performance_summary_dic['second_class_upper'] = int(class_performance_summary_dic['second_class_upper']+1)
                return 'GSD (V. Good)'
            elif  cgpa >= 2.40 and cgpa <= 3.49:
                class_performance_summary_dic['second_class_lower'] = int(class_performance_summary_dic['second_class_lower']+1)
                return 'GSD (Good)'
            elif  cgpa >= 1.50 and cgpa <= 2.39:
                class_performance_summary_dic['third_class'] = int(class_performance_summary_dic['third_class']+1)
                return 'GSD (Average)'
            elif  cgpa >= 1.00 and cgpa <= 1.49:
                class_performance_summary_dic['pass'] = int(class_performance_summary_dic['pass']+1)
                return 'PRB (Fair)'
            elif  cgpa < 1.00 :
                class_performance_summary_dic['poor_grad'] = int(class_performance_summary_dic['poor_grad']+1)
                return 'WRN (V. Poor)'
        else:
            if cgpa >= 4.50:
                class_performance_summary_dic['excellent'] = int(class_performance_summary_dic['excellent']+1)
                return 'GSD (Excellent)'
            elif  cgpa >= 3.50 and cgpa <= 4.49:
                class_performance_summary_dic['vgood'] = int(class_performance_summary_dic['vgood']+1)
                return 'GSD (V. Good)'
            elif  cgpa >= 2.40 and cgpa <= 3.49:
                class_performance_summary_dic['good'] = int(class_performance_summary_dic['good']+1)
                return 'GSD (Good)'
            elif  cgpa >= 1.50 and cgpa <= 2.39:
                class_performance_summary_dic['average'] = int(class_performance_summary_dic['average']+1)
                return 'GSD (Average)'
            elif  cgpa >= 1.00 and cgpa <= 1.49:
                class_performance_summary_dic['fair'] = int(class_performance_summary_dic['fair']+1)
                return 'PRB (Fair)'
            elif  cgpa < 1.00 :
                class_performance_summary_dic['poor'] = int(class_performance_summary_dic['poor']+1)
                return 'WRN (V. Poor)'
    else:
        if cgpa >= 4.50:
            class_performance_summary_dic['excellent'] = int(class_performance_summary_dic['excellent']+1)
            return 'GSD (Excellent)'
        elif  cgpa >= 3.50 and cgpa <= 4.49:
            class_performance_summary_dic['vgood'] = int(class_performance_summary_dic['vgood']+1)
            return 'GSD (V. Good)'
        elif  cgpa >= 2.40 and cgpa <= 3.49:
            class_performance_summary_dic['good'] = int(class_performance_summary_dic['good']+1)
            return 'GSD (Good)'
        elif  cgpa >= 1.50 and cgpa <= 2.39:
            class_performance_summary_dic['average'] = int(class_performance_summary_dic['average']+1)
            return 'GSD (Average)'
        elif  cgpa >= 1.00 and cgpa <= 1.49:
            class_performance_summary_dic['fair'] = int(class_performance_summary_dic['fair']+1)
            return 'PRB (Fair)'
        elif  cgpa < 1.00 :
            class_performance_summary_dic['poor'] = int(class_performance_summary_dic['poor']+1)
            return 'WRN (V. Poor)'


def control_null_value_1(val):
    if val is None:
        return ' '
    else:
        return str(round(val,2))

def control_null_value_2(val):
    if val is None:
        return ' '
    else:
        return str(round(val))

def get_stud_oustanding_2(stud,courses_from_reg,courses_from_curr,list_all_course_code_and_equivalence, request,out_excep,class_performance_summary_dic):
    
    list_reg_courses = [row['course_code'].strip() for row in courses_from_reg 
                    if row['matric_number_fk'] == f"{stud['matric_number']}"] 
    
    list_reg_pass_courses = [row['course_code'].strip() for row in courses_from_reg 
                if row['matric_number_fk'] == f"{stud['matric_number']}" and row['grade']!='F']
    
    list_reg_failed_courses = [row['course_code'].strip() for row in courses_from_reg 
                if row['matric_number_fk'] == f"{stud['matric_number']}" and row['grade']=='F']
   
    list_reg_failed_courses_not_in_list_reg_pass_courses = []
    for item in list_reg_failed_courses:
        if item in list_reg_pass_courses:
            continue
        else:
            list_reg_failed_courses_not_in_list_reg_pass_courses.append(item)
    list_curr_courses = [row['course_code'].strip() for row in courses_from_curr]
    courses_in_curr_not_reg = list((Counter(list_curr_courses) - Counter(list_reg_courses)).elements())
    my_out_excep = [item['course_code'].strip() for item in out_excep if item['mat'] == f"{stud['matric_number']}"]
    courses = []
    combined = list(set(list_reg_failed_courses_not_in_list_reg_pass_courses + courses_in_curr_not_reg))
    
    # for index, course_code_loop in enumerate(combined, start=1):
    #     filter1 = [{'course_code':row['course_code'],
    #                 'eqv':row['eqv'],
    #                 'unit_id':row['unit_id']} for row 
    #                 in list_all_course_code_and_equivalence if row['course_code'] == course_code_loop]
    #     if len(filter1) >0: 
    #          filter2 = [row2['course_code'] for row2 in list_all_course_code_and_equivalence if row2['eqv'] == filter1[0]['eqv']]
    #          eqv_fac = []
    #          list_all_eqv_not_pass = []
    #          for index,eqv_course in enumerate(filter2, start=1):
    #              list_all_eqv_not_pass.append(eqv_course)
    #              if eqv_course in list_reg_pass_courses:
    #                  combined = [x for x in combined if x not in  [cour for cour in filter2]]  
    #                  break
    #              elif  eqv_course not in list_reg_pass_courses  and index == len(filter2):
    #                  combined = [x for x in combined if x not in  [cour for cour in filter2]]
    #                  failed_eqv = [x for x in list_curr_courses if x in list_all_eqv_not_pass]
    #                  if len(failed_eqv)==1:
    #                      combined.append(failed_eqv[0])
    #                  else:
    #                      for x in failed_eqv:
    #                          combined.append(x)
   
    
    for index, course in enumerate(set(combined), start=1):
        if course in my_out_excep:
            continue
        courses.append(course)
    nowCourse = ''
    for ind,cor in  enumerate(courses, start=1):
        nowCourse += cor
        if ind != len(courses):
            nowCourse += ' , '
            if ind == 3:
                nowCourse +='...'
                break
    return [len(courses),nowCourse, [stud,courses]]


def get_stud_oustanding_for_online_reg(stud,courses_from_reg,courses_from_curr,list_all_course_code_and_equivalence, request,out_excep,list_of_courses):

    list_reg_courses = [row['course_code'].strip() for row in courses_from_reg 
                    if row['matric_number_fk'] == f"{stud['matric_number']}"] 
    
    list_reg_pass_courses = [row['course_code'].strip() for row in courses_from_reg 
                if row['matric_number_fk'] == f"{stud['matric_number']}" and row['grade']!='F']
    
    list_reg_failed_courses = [row['course_code'].strip() for row in courses_from_reg 
                if row['matric_number_fk'] == f"{stud['matric_number']}" and row['grade']=='F']
   
    list_reg_failed_courses_not_in_list_reg_pass_courses = []
    for item in list_reg_failed_courses:
        if item in list_reg_pass_courses:
            continue
        else:
            list_reg_failed_courses_not_in_list_reg_pass_courses.append(item)
    list_curr_courses = [row['course_code'].strip() for row in courses_from_curr]
    courses_in_curr_not_reg = list((Counter(list_curr_courses) - Counter(list_reg_courses)).elements())
    my_out_excep = [item['course_code'].strip() for item in out_excep if item['mat'] == f"{stud['matric_number']}"]
    courses = []
    combined = list(set(list_reg_failed_courses_not_in_list_reg_pass_courses + courses_in_curr_not_reg))
    # for index, course_code_loop in enumerate(combined, start=1):
    #     filter1 = [{'course_code':row['course_code'],
    #                 'eqv':row['eqv'],
    #                 'unit_id':row['unit_id']} for row 
    #                 in list_all_course_code_and_equivalence if row['course_code'] == course_code_loop]
    #     if len(filter1) >0: 
    #          filter2 = [row2['course_code'] for row2 in list_all_course_code_and_equivalence 
    #                     if row2['eqv'] == filter1[0]['eqv']]
    #          eqv_fac = []
    #          list_all_eqv_not_pass = []
    #          for index,eqv_course in enumerate(filter2, start=1):
    #              list_all_eqv_not_pass.append(eqv_course)
    #              if eqv_course in list_reg_pass_courses:
    #                  combined = [x for x in combined if x not in  [cour for cour in filter2]]  
    #                  break
    #              elif  eqv_course not in list_reg_pass_courses  and index == len(filter2):
    #                  combined = [x for x in combined if x not in  [cour for cour in filter2]]
    #                  failed_eqv = [x for x in list_curr_courses if x in list_all_eqv_not_pass]
    #                  if len(failed_eqv)==1:
    #                      combined.append(failed_eqv[0])
    #                  else:
    #                      for x in failed_eqv:
    #                          combined.append(x)
    
    for index, course in enumerate(set(combined), start=1):
        if course in my_out_excep:
            continue
        sorted_data = sorted([item for item in list_of_courses if item['course_code'] == course], key=lambda x: x['course_code'])
        if len(sorted_data) > 0:
            courses.append(sorted_data[-1])
    # nowCourse = ''
    # for ind,cor in  enumerate(courses, start=1):
    #     nowCourse += cor
    #     if ind != len(courses):
    #         nowCourse += ' , '
    #         if ind == 3:
    #             nowCourse +='...'
    #             break
 
    return courses

def get_all_outstanding_courses_for_separate_printing(outstdList):
    res = """<table class="result_table" width="400px">  
    <tr><th style="text-align: left;width: 2px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">PN</th><th style="text-align: left">Matric Number</th>
    <th style="text-align: left">Names</th><th style="text-align: left">Outstanding(s)</th></tr>
       """
    for index,item in enumerate(outstdList, start=1):
        outstdString = ''
        if len(item[1]) == 0:
            continue #
        for ind,out in  enumerate(item[1], start=1):
            outstdString +=out
            if ind != len(item[1]):
                 outstdString += ' , '
        res += """<tr><td>"""+ str(index)+"""</td><td style="text-align: left;width: 20px;height: 20px;padding:2px 2px 2px 2px;overflow:hidden;white-space:nowrap;">"""+str(item[0]['matric_number'])+"""</td>
        <td style="text-align: left;width: 50px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(item[0]['surname']).upper()+ """   """+str(item[0]['firstname']).upper()+ """   """+str(item[0]['othername']).upper()+ """
        </td><td>"""+str(outstdString)+"""</td></tr>"""
    res +="</table>"
    return res


def is_integer(value):
    try:
        int(value)
        return True
    except ValueError:
        return False

def get_total_unit_reg_in_semester(query):
    unit = 0
    for rec in query:
        if is_integer(rec.unit):
            unit += int(rec.unit)
    return unit

def get_all_courses_in_dic(courses):
    list_courses = {}
    for course in courses:
        list_courses[course.course_code] = course.score
    return list_courses


def get_formatted_header_query(query):
    res_list = []
    track_list = []
    for q in query:
        if q['course_code'] not in track_list:
            res_list.append(q)
            track_list.append(q['course_code'])
    return res_list

def get_unique_courses_desc(query):
    query = sorted(query, key=lambda x: x['course_code'])
    res_list = []
    track_list = []
    for q in query:
        if q['course_code'] not in track_list:
            res_list.append({'course_code':q['course_code'],'course_title':q['course_title']})
            track_list.append(q['course_code'])
    res = """<table class="result_table"> 
            <tr><th style="text-align: left" >SN</th><th style="text-align: left">Course Code</th><th style="text-align: left">Course Title</th></tr>
       """
    if len(res_list) > 0:
        for index, row in enumerate(res_list, start=1):
            res += """<tr><td>"""+ str(index)+"""</td><td>"""+row['course_code']+"""</td><td>"""+row['course_title']+"""</td></tr>"""
    res +="</table>"
    return res



def get_score_for_current_course_header(courses_score_dic,course):
     if course['course_code'] in courses_score_dic.keys():
        if courses_score_dic[course['course_code']] == -1:
            return 'r'
        else: return courses_score_dic[course['course_code']]
     return ''

def get_table_header_row(unique_courses_header):      
       table_header = """<tr >
       <th style="text-align: center;width:2px;height: 5px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;"> SN</th>
       <th style="text-align: center;width:18px;height: 5px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">Matric Number</th>
       <th style="text-align: center;width:20px;height: 5px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">Names</th>
       <th style="text-align: center;width:3px;height: 5px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">TUR</th>
        """
       for obj in unique_courses_header:
           table_header+= """<th  style="text-align: center;height: 20px;padding:0px;margin:0;overflow:hidden;white-space:nowrap;">
            <div  >"""+  str(obj['course_code'])+"""
            <h6 style="white-space:nowrap;padding:1px;margin:0;"> """+ str(obj['unit'])+"""</h6>
            <h6>""" +str(obj['status']) +"""</h6>
            </div></th>"""
       table_header += """</tr>"""
       return table_header


def get_page_header(request, prev_level,get_programme):
    dept = Department.objects.filter(id = get_programme.department.id).first()
    faculty = Faculty.objects.filter(id = dept.faculty.id).first().faculty    
    if request.POST.get('level').endswith('+') or request.POST.get('level').endswith('F'):
        prev_level = request.POST.get('level')
    str_data = ''
    str_data +=  """   <div class="page"> {% load static %}
            <div class="header">
                <img src=" static/images/run_logo_big.png" class="logo"/>
                <img src="static/images/rcm_logo.png" class="run_logo"/>
		<h3>THE REDEEMED COLLEGE OF MISSIONS (RCM) EDE, OSUN STATE</h3>
		<h4> (IN COLLABORATION WITH THE REDEEMER'S UNIVERSITY, EDE, OSUN STATE) </h4>
		<h5> """+ str(request.POST['to_print'].upper()) +""" FOR PRESENTATION OF EXAMINATION RESULTS</h5>
         <table>
		    <tr>
			<td style="text-align: left">FACULTY OF <strong>""" + str(faculty) + """</strong></td>
			<td style="text-align: left">Department OF <strong>""" + str(dept.department) + """</strong></td>"""
    if get_programme.certificate_awarded_code not in ["DIPLOMA"]:
        str_data += """<td style="text-align: right">Degree: <strong>""" + str(get_programme.certificate_awarded_code) + """</strong></td>"""
			
    str_data += """ </tr><tr>
			<td style="text-align: left">PROGRAMME: <strong>""" + str(get_programme.programme) + """</strong>"""
    if get_programme.certificate_awarded_code  in ["DIPLOMA"]:
        if int(request.POST.get("level")) == 100:
            str_data += """ <strong>DIPLOMA ONE</strong></td>"""
        else:
            str_data += """ <strong>DIPLOMA TWO</strong></td>"""
    else:
        str_data += """</td><td style="text-align: left">LEVEL: <strong>""" + str(prev_level) + """</strong></td>"""
			
    str_data += """	    </tr><tr>
			<td style="text-align: left">SESSION: <strong>""" + str(request.POST["session"]) + """</strong></td>
			<td style="text-align: left">SEMESTER: <strong>""" + str(request.POST["semester"]) + """</strong></td>
		    </tr>
		</table>
	    </div>
            <div class="header2">
       
	    </div>"""
    return str_data
    
        

def get_static_table_header_for_summary_sheet():
    return """<table class="result_table" >
    <tr><th>SN </th> <th> Matric Number</th> <th>Names </th> <th>Prev CTNUR </th>
    <th>Prev CTNUP </th> <th>Prev CTCP </th> <th>Prev CGPA </th>
    <th>Curr TNUR </th> <th>Curr TNUP </th> <th> Curr TCP </th> <th>Curr GPA </th>
    <th>Outstd</th> <th>CTNUR </th> <th> CTNUP </th> <th> CTCP </th> <th> CGPA </th>
    <th> Outstanding Course </th> <th>Status</th>
    </tr>
    """

def get_summary_sheet_abbr_details(class_performance_summary_dic, request):
    # 
    res = ''
    if request.POST.get('level') in ['400','400+', '500', '500+']:
        if request.POST.get('level').endswith('+') or (request.POST.get('level').endswith('+') is False and request.POST.get('semester') =='2'):
            res +=  """
                <table ><tr> <td> 
                <table width="30%" class="result_table2" style="display:inline-table;">
                    <tr><span style="margin-left: 5%;">Class Performance Summary</span></tr>
                    <tr>
                        <td>1st Class</td>
                        <td>2nd Class Upper</td>
                        <td>2nd Class Lower</td>
                        <td>3rd Class </td>
                        <td>Pass </td>
                        <td>Poor </td>
                        <td>Non Grad </td>
                    </tr> <tr>
                        <td>"""+ str(class_performance_summary_dic['first_class']) +"""</td>
                        <td>"""+ str(class_performance_summary_dic['second_class_upper']) +"""</td>
                        <td>"""+ str(class_performance_summary_dic['second_class_lower']) +"""</td>
                        <td>"""+ str(class_performance_summary_dic['third_class']) +"""</td>
                        <td>"""+ str(class_performance_summary_dic['pass']) +"""</td>
                        <td>"""+ str(class_performance_summary_dic['poor_grad']) +"""</td>
                        <td>"""+ str(class_performance_summary_dic['non_grad']) +"""</td>
                    </tr>"""
        else:
            res += """
        <table ><tr> <td> 
        <table width="30%" class="result_table2" style="display:inline-table;">
            <tr><span style="margin-left: 5%;">Class Performance Summary</span></tr>
            <tr>
                <td>Excellent</td>
                <td>Very Good</td>
                <td>Good</td>
                <td>Average</td>
                <td>Fair</td>
                <td>Poor</td>
            </tr> <tr>
                <td>"""+ str(class_performance_summary_dic['excellent']) +"""</td>
                <td>"""+ str(class_performance_summary_dic['vgood']) +"""</td>
                <td>"""+ str(class_performance_summary_dic['good']) +"""</td>
                <td>"""+ str(class_performance_summary_dic['average']) +"""</td>
                <td>"""+ str(class_performance_summary_dic['fair']) +"""</td>
                <td>"""+ str(class_performance_summary_dic['poor']) +"""</td>
            </tr>"""
    else: 
        res += """
        <table ><tr> <td> 
        <table width="30%" class="result_table2" style="display:inline-table;">
            <tr><span style="margin-left: 5%;">Class Performance Summary</span></tr>
            <tr>
                <td>Excellent</td>
                <td>Very Good</td>
                <td>Good</td>
                <td>Average</td>
                <td>Fair</td>
                <td>Poor</td>
            </tr> <tr>
                <td>"""+ str(class_performance_summary_dic['excellent']) +"""</td>
                <td>"""+ str(class_performance_summary_dic['vgood']) +"""</td>
                <td>"""+ str(class_performance_summary_dic['good']) +"""</td>
                <td>"""+ str(class_performance_summary_dic['average']) +"""</td>
                <td>"""+ str(class_performance_summary_dic['fair']) +"""</td>
                <td>"""+ str(class_performance_summary_dic['poor']) +"""</td>
            </tr>"""
         
         
    res += """</table></td>

        <td><table width="30%" class="result_table2" style="display:inline-table;">
            <tr><span style="margin-left: 5%;">INTERPRETATION OF TERMS</span></tr>
           <tr>
                <td>TNUR = Total Number of Units Registered</td>
                   
           </tr>
           <tr>
                <td>TCP = Total Credit Point</td>
                   
           </tr>
           <tr>
                <td>TNUP = Total Number of Units Passed </td>
                   
           </tr>
           <tr>
                <td>GPA = Grade Point Average</td>
                   
           </tr>
           <tr>
                <td>GSD = Good Standing</td>
                   
           </tr>
           <tr>
                <td>PRB = Probation</td>
                   
           </tr>
           <tr>
                <td>WRN = Warning</td>
                   
           </tr>
           <tr>
                <td>WDL = Withdrawal</td>
                   
           </tr>
         
        </table>
            
        </td>
        
         </tr> 
         
         <tr> 
            <td>
             <table  class="result_table2" style="display:inline-table;">
            <tr>
                <td style="border:0;">   <pre>
            Head of Department                    Dean                                  External Examiner
            Name: _____________________           Name:_____________________            Name:_____________________

            Sign: _____________________           Sign:_____________________            Sign:_____________________

            Date: _____________________           Date:_____________________            Date:_____________________
            </pre></td>
            </tr>
            </table>
             </td>
         </tr>
          </table>  
       
        <div class="print_footer">
            Generated on the """ + str(datetime.now()) + """<br><br>
        </div>
    </div> """

    return res


def get_summary_table_2(cur_prev_result,courses_from_reg,courses_from_curr,prev_level,list_all_course_code_and_equivalence,request,out_excep,get_programme):
    table_data = ''
    class_performance_summary_dic = {'excellent':0, 'vgood':0, 'good':0,'average':0,'fair':0,'poor':0,
                                     'first_class':0, 'second_class_upper':0,
                                            'second_class_lower':0,'third_class':0,'pass':0,
                                            'poor_grad':0,'non_grad':0}
    list_for_all_outstanding_courses_for_separate_printing = []
    table_data += get_page_header(request,prev_level,get_programme)
    head_tracker = 0
    last_index = 0
    sn = 0
    othername=''
    for main_index, stud in enumerate(cur_prev_result, start=1):
        if main_index > last_index:
            last_index = main_index
        head_tracker +=1
        if main_index == 1:
                table_data +=  get_static_table_header_for_summary_sheet()
        val_prepare_get_values_for_summary_sheet = prepare_get_values_for_summary_sheet_2(stud['sub'].all(),courses_from_reg,courses_from_curr,list_all_course_code_and_equivalence,request,stud,class_performance_summary_dic,out_excep,list_for_all_outstanding_courses_for_separate_printing)
        if val_prepare_get_values_for_summary_sheet == '':
            continue
        sn +=1
        if stud['othername'] is not None:
                    othername = stud['othername']
        table_data += """<tr><td style="text-align: left;width: 5px;height: 20px;padding:0px">"""+ str(sn) + """</td>
         <td style="text-align: left;width: 50px;height: 20px;padding:1px">"""+ stud['matric_number'] + """</td>
         <td style="text-align: left;width: 60px;height: 20px;padding:1px;overflow:hidden;white-space:nowrap;"> """+ str(stud['surname']).upper() + """   """+str(stud['firstname']).upper() + """   """+str(othername).upper()+ """</td>
         """+val_prepare_get_values_for_summary_sheet+"""
         </tr>"""
        if head_tracker == 25 and main_index != len(cur_prev_result):
                table_data += """</table></div></br></br>""" 
                table_data +=get_page_header(request,prev_level,get_programme)+get_static_table_header_for_summary_sheet()
                head_tracker = 0
        if len(cur_prev_result) == last_index: 
            if head_tracker <= 15:
                table_data += """</table></br></br>"""+get_summary_sheet_abbr_details(class_performance_summary_dic, request)+"""</div>"""
            elif head_tracker > 15:
                 table_data += """</table></div></br></br>""" 
                 table_data +=get_page_header(request,prev_level,get_programme)+get_summary_sheet_abbr_details(class_performance_summary_dic, request)+"""</table></div>"""
  
     
    if len(list_for_all_outstanding_courses_for_separate_printing)>0:
        table_data += get_page_header(request,prev_level,get_programme)+ get_all_outstanding_courses_for_separate_printing(list_for_all_outstanding_courses_for_separate_printing)

    t = Template(table_data)
    c = Context({'test':cur_prev_result})
    return t.render(c)


def get_regular_result_response(stud_reg, course_desc,prev_level, str_table,request,unique_courses_header,get_programme):
    str_table += get_page_header(request,prev_level,get_programme)
    head_tracker = 0
    last_index = 0
    othername = ''
    for main_index, stud in enumerate(stud_reg, start=1): 
        if main_index > last_index:
            last_index = main_index
        tur = str(get_total_unit_reg_in_semester(stud['sub']) )
        if main_index == 1:
                str_table += """<table class="result_table" >"""
                str_table +=get_table_header_row(unique_courses_header)
        head_tracker +=1
        if stud['othername'] is not None:
                    othername = stud['othername']
        # firstName = stud['firstname'].split(' ')
        courses_score_dic = get_all_courses_in_dic(stud['sub'])
        str_table += """ <tr >
    <td style="text-align: left;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(main_index) +"""</td>
    <td style="text-align: center;width:18px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ stud['matric_number'] +"""</td>
    <td style="text-align: left;width: 20px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(stud['surname']).upper()+"""  """ +str(stud['firstname']).upper()+"""   """+str(othername).upper()+ """</td>
    <td style="text-align: center;width:3px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+tur+"""</td>"""
        for ind,course in enumerate(unique_courses_header):
            str_table +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_score_for_current_course_header(courses_score_dic,course))+"""</td>""" 
        
        str_table += """</tr> """  
        
        if head_tracker == 23 and main_index != len(stud_reg) :
                str_table += """</table></div></br></br>"""
                str_table +=get_page_header(request,prev_level,get_programme)+"""<table class="result_table">"""+get_table_header_row(unique_courses_header)
                head_tracker = 0
        if len(stud_reg)  == last_index:
            if head_tracker <= 10:
                str_table += """</table></br></br>"""+get_unique_courses_desc(course_desc)+"""</div>"""
            elif head_tracker > 10:
                 str_table += """</table></div></br></br>""" 
                 str_table +=get_page_header(request,prev_level,get_programme)+get_unique_courses_desc(course_desc)+"""</table></div>"""
       
    return str_table


def second_part(stud_reg,prev_level,request,course_header_2,course_header_1,sn_list_to_be_used_by_second_part,get_programme):
    str_table = ''
    head_tracker = 0
    last_index = 0
    othername = ''
    for main_index, stud in enumerate(stud_reg, start=1): 
        if main_index > last_index:
            last_index = main_index
        tur = str(get_total_unit_reg_in_semester(stud['sub']) )
        head_tracker +=1
        if stud['othername'] is not None:
                    othername = stud['othername']
        courses_score_dic = get_all_courses_in_dic(stud['sub'])
        str_table += """ <tr >
    <td style="text-align: left;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(sn_list_to_be_used_by_second_part[main_index-1]) +"""</td>
    <td style="text-align: center;width:18px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ stud['matric_number'] +"""</td>
    <td style="text-align: left;width: 20px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(stud['surname']).upper()+"""  """ +str(stud['firstname']).upper()+"""   """+str(othername).upper()+ """</td>
    <td style="text-align: center;width:3px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+tur+"""</td>"""
        for ind,course in enumerate(course_header_2):
            str_table +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_score_for_current_course_header(courses_score_dic,course))+"""</td>""" 
        
        str_table += """</tr> """  
        
        if head_tracker == 23 and main_index == len(stud_reg) :
                str_table += """</table></div></br></br>"""
                str_table +=get_page_header(request,prev_level,get_programme)+"""<table class="result_table">"""+get_table_header_row(course_header_1)
                head_tracker = 0
                break
        if len(stud_reg)  == last_index:
            break
       
    return str_table





def get_multiple_page_result_response(stud_reg, course_desc,prev_level, str_table,request,course_header_1,course_header_2,get_programme):
    str_table += get_page_header(request,prev_level,get_programme)
    head_tracker = 0
    last_index = 0
    new_stud_to_be_used_by_second_part = []
    sn_list_to_be_used_by_second_part = []
    othername =''
    for main_index, stud in enumerate(stud_reg, start=1): 
        new_stud_to_be_used_by_second_part.append({'matric_number': stud['matric_number'], 
                                                    'surname': stud['surname'], 'firstname': stud['firstname'], 'othername':stud['othername'],
                                                    'sub': stud['sub']})
        sn_list_to_be_used_by_second_part.append(main_index)
        if main_index > last_index:
            last_index = main_index
        tur = str(get_total_unit_reg_in_semester(stud['sub']) )
        if main_index == 1:
                str_table += """<table class="result_table" >"""
                str_table +=get_table_header_row(course_header_1)
        head_tracker +=1
        if stud['othername'] is not None:
                    othername = stud['othername']
        # firstName = stud['firstname'].split(' ')
        courses_score_dic = get_all_courses_in_dic(stud['sub'])
        str_table += """ <tr >
    <td style="text-align: left;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(main_index) +"""</td>
    <td style="text-align: center;width:18px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ stud['matric_number'] +"""</td>
    <td style="text-align: left;width: 20px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(stud['surname']).upper()+"""  """ +str(stud['firstname']).upper()+"""   """+str(othername).upper()+ """</td>
    <td style="text-align: center;width:3px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+tur+"""</td>"""
        for ind,course in enumerate(course_header_1):
            str_table +="""<td style="text-align: center;width:2px;height: 20px;padding:0px 0px 0px 0px;overflow:hidden;white-space:nowrap;">"""+ str(get_score_for_current_course_header(courses_score_dic,course))+"""</td>""" 
        
        str_table += """</tr> """  
        track_count = head_tracker - 1
        if head_tracker == 23 and main_index != len(stud_reg) :
                str_table += """</table></div></br></br>"""
                str_table += get_page_header(request,prev_level,get_programme)+"""<table class="result_table" >"""+get_table_header_row(course_header_2)
                str_table += second_part(new_stud_to_be_used_by_second_part,prev_level,request,course_header_2,course_header_1,sn_list_to_be_used_by_second_part,get_programme)
                head_tracker = 0
                new_stud_to_be_used_by_second_part = []
                sn_list_to_be_used_by_second_part = []
        if head_tracker <=23 and main_index == len(stud_reg):
                str_table += """</table></div></br></br>"""
                str_table += get_page_header(request,prev_level,get_programme)+"""<table class="result_table" >"""+get_table_header_row(course_header_2)
                str_table += second_part(new_stud_to_be_used_by_second_part,prev_level,request,course_header_2,course_header_1,sn_list_to_be_used_by_second_part,get_programme)
        if len(stud_reg)  == last_index:
            if head_tracker <= 10:
                str_table += """</table></br></br>"""+get_unique_courses_desc(course_desc)+"""</div>"""
            elif head_tracker > 10:
                 str_table += """</table></div></br></br>""" 
                 str_table +=get_page_header(request,prev_level,get_programme)+get_unique_courses_desc(course_desc)+"""</table></div>"""
       
    return str_table

    
def get_broadsheet_table(stud_reg, unique_courses, course_desc,prev_level, request,get_programme):
    str_table = ''
    get_len = len(get_formatted_header_query(unique_courses))
    unique_courses_header = ''
    if get_len <= 22:
         unique_courses_header = get_formatted_header_query(unique_courses)
         str_table += get_regular_result_response(stud_reg, course_desc,prev_level, str_table,request,unique_courses_header,get_programme)
    else:
        course_header_1 = get_formatted_header_query(unique_courses) [:22]
        course_header_2 = get_formatted_header_query(unique_courses) [22:]

        str_table += get_multiple_page_result_response(stud_reg, course_desc,prev_level, str_table,request,course_header_1,course_header_2,get_programme)
    
    str_table += "</table>" 
    t = Template(str_table)
    c = Context({'test':stud_reg})
    return t.render(c)


