from rest_framework.decorators import  api_view
from django.contrib.auth.decorators import login_required
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, generics
from rest_framework import permissions,authentication
from django.db.models import Prefetch
from django.contrib.auth import authenticate
# from user_agents import parse
from django.db import  transaction
import io, csv, pandas as pd
from base.baseHelper import session_semester_config
from users.models import User,LecturerCourse
from students.models import (Programme,Department,Curriculum,Student,Registration,OutstandException,Course) #Course
from users.api.serializer import (ProgrammeSerializer,CurriculumSerializer,CourseSerializer,StudentSerializer,
                                  RegistrationSerializer,UserSerializer,GetUserSerializer,LecturerCourseSerializer) 





@login_required(login_url='index')
@api_view(['POST'])
def approve_disapprove_user_courses_in_semester(request):
   
    try:
        if 'email' in request.POST and request.POST['email'] and len(request.POST.getlist('courses[]'))>0:
            if request.data['type'].upper() == 'APPROVE':
                with transaction.atomic():
                    course_list = LecturerCourse.objects.select_for_update().filter(lecturer=request.data['email'],id__in=request.POST.getlist('courses[]'),settings=session_semester_config().id)
                    for course in course_list:
                        course.status = 'APPROVED'
                        course.save()
                    return Response({'status':'success','message':'Course(s) approved!','data':''}, status=status.HTTP_200_OK)
            elif request.data['type'].upper() == 'DISAPPROVE':
                with transaction.atomic():
                    course_list = LecturerCourse.objects.select_for_update().filter(lecturer=request.data['email'],id__in=request.POST.getlist('courses[]'),settings=session_semester_config().id)
                    for course in course_list:
                        course.status = 'PENDING'
                        course.save()
            else:
                return Response({'status':'failed','message':'Error with request type','data':''}, status=status.HTTP_400_BAD_REQUEST)

        return Response({'status':'failed','message':'Error with email/courses supplied','data':''}, status=status.HTTP_400_BAD_REQUEST)
    #     
    except LecturerCourse.DoesNotExist:
        return Response({'status':'failed','message':'Error performing action on lect courses','data':''}, status=status.HTTP_400_BAD_REQUEST)



@api_view(['POST', 'GET'])
def get_lecturer_courses_in_semester_for_approval(request):
    if 'email' in request.POST.keys() and request.POST['email']:
        settings = session_semester_config()
        courses = [{'id':row.id,'course_code':row.course_code,'lecturer':row.lecturer.email}
         for row in LecturerCourse.objects.filter(lecturer=request.POST['email'],
        settings=settings.id, status='PENDING')]
        return Response({'status':'success','message':'Courses gotten successfully!','data':courses}, status=status.HTTP_200_OK)

    return Response({'status':'failed','message':'Error fetching courses','data':''}, status=status.HTTP_400_BAD_REQUEST)





class LecturerCourseView(APIView):

    authentication_classes = [authentication.SessionAuthentication, authentication.BasicAuthentication]
    permission_classes = [permissions.IsAuthenticated]
  

    def get(self, request, format=None):
        
        course_list =  Course.objects.all().order_by('course_code')
        serializer = CourseSerializer(course_list, many=True)
        return Response({'status':'success','message':'Courses gotten successfully!','data':serializer.data}, status=status.HTTP_200_OK)

       
    def post(self, request, format=None):
        
        if request.data.getlist('courses[]') and len(request.data.getlist('courses[]')) >0:
            courses_obj = [LecturerCourse(course_code=course, lecturer=request.user,
            status='PENDING', settings=session_semester_config()) for course in request.data.getlist('courses[]')]
            bulk_create = LecturerCourse.objects.bulk_create(courses_obj, ignore_conflicts=True)
            
            request.session['pendCourses'] = LecturerCourse.objects.filter(lecturer=request.user,status='PENDING').count()
            request.session.modified = True
            return Response({'status':'success','message':'Courses added successfully!','data':""}, status=status.HTTP_200_OK)



    def put(self, request, format=None):
       
        return Response({"data":"put data"})


lecturer_course_view = LecturerCourseView.as_view()




def get_grade_from_score(score):
        score = int(score)
        if score >= 70 :
            return 'A'
        elif  score >= 60 and score < 70 :
            return 'B'  
        elif score >= 50 and score < 60 :
            return 'C'
        elif  score >= 45 and score < 50 :
            return 'D'
        elif  score >= 40 and score < 45 :
            return 'E'
        elif  score < 40 :
            return 'F'

@api_view(['POST', 'Get'])
def correct_grade(request):
    regs = Registration.objects.all()
    for reg in regs:
        reg.grade = get_grade_from_score(reg.score)
        reg.save()
    return Response({'status':'success','message':'Records updated successfully!','data':'res_data'}, status=status.HTTP_200_OK)


@login_required(login_url='index')
@api_view(['POST'])
def update_regs_with_score(request):
    try:
        csv_file = request.FILES['course_file']
        if  csv_file.name.endswith('.csv'):
            reader = pd.read_csv(csv_file)
            settings = session_semester_config()
            res_data = []
            with transaction.atomic():
                for  _, row in reader.iterrows():
                    updated = Registration.objects.filter(matric_number_fk=row[0],
                    course_code= request.POST['course_code'],session_id=settings.session,semester=settings.semester_code).update(score=row[1])
                    if updated !=1:
                        res_data.append(row[0])
            return Response({'status':'success','message':'Records updated successfully!','data':res_data}, status=status.HTTP_200_OK)

        return Response({'status':'failed','message':'Error updating rocord','data':''}, status=status.HTTP_400_BAD_REQUEST)

    except:

        return Response({'status':'failed','message':'Error updating rocord from catch','data':''}, status=status.HTTP_400_BAD_REQUEST)


@login_required(login_url='index')   
@api_view(['GET', 'POST', 'PATCH','PUT'])
def manage_programmes(request):
    if request.method == "GET":
        programmes = Programme.objects.all()
        serializer = ProgrammeSerializer(programmes, many=True)
        return Response({'message':'success','data':serializer.data}, status=status.HTTP_200_OK)
    
    elif request.method == "POST":
        pass



class ManageCurriculumApiView(APIView):
    # add permission to check if user is authenticated
    permission_classes = [permissions.IsAuthenticated]
    def get_instance(self, query_id):
        instance = Curriculum.objects.get(id = query_id)
        if not instance:
            return None
        return instance
   
    # 3. Retrieve
    def get(self, request, *args, **kwargs):
        curr = Curriculum.objects.all()
        serializer = CurriculumSerializer(curr, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    def post(self, request, *args, **kwargs):
     
        ''' post can either be mass action from CSV file or single action'''
        try:
            if request.data.get('post_type') == 'SINGLE':
                data = {'programme':Programme.objects.get(id = request.data.get('prog_id')), 
                    'course_code':request.data.get('course_code'),'course_title':request.data.get('course_title'), 
                    'semester':request.data.get('semester'),'unit':request.data.get('unit'), 
                     'status':request.data.get('status'), 'level':request.data.get('level')}
                serializer = CurriculumSerializer(data=data)
                if serializer.is_valid():
                    serializer.save()
                    return Response(serializer.data, status=status.HTTP_201_CREATED)
                return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
            
            elif request.data.get('post_type') == 'MASS':
                csv_file = request.FILES['curriculum_file']
                if  csv_file.name.endswith('.csv'):
                    reader = pd.read_csv(csv_file)
                    with transaction.atomic(): 
                        bulk_curr = [Curriculum(programme=Programme.objects.get(id = request.data.get('prog_id')), 
                                                course_code=row[0],course_title=row[1], semester=row[2],
                                                 unit=row[3], status=row[4], level=row[5])
                                                   for  _, row in reader.iterrows()]
                        bulk_create = Curriculum.objects.bulk_create(bulk_curr, ignore_conflicts=True)
                    return Response({'status':'success','message':'Records updated successfully!','data':'bulk_create'}, status=status.HTTP_200_OK)

                return Response({'status':'failed','message':'Kindly upload CSV file','data':''}, status=status.HTTP_400_BAD_REQUEST)
            else:
                return Response({'status':'failed','message':'Undefined request type send','data':''}, status=status.HTTP_400_BAD_REQUEST)

        except:

            return Response({'status':'failed','message':'Error creating Curriculum from catch','data':''}, status=status.HTTP_400_BAD_REQUEST)
    
    # 4. Update
    def put(self, request, *args, **kwargs):
        '''
        Updates the curriculum item with given curr_id if exists
        '''
        curr_instance = self.get_instance(request.data.get('curr_id'))
        if curr_instance is None:
            return Response({"res": "Object with curriculum id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
        _prog = Programme.objects.get(id = request.data.get('prog_id')).id if request.data.get('prog_id') is not None else curr_instance.programme.id
        _course_code = request.data.get('course_code') if request.data.get('course_code') is not None else curr_instance.course_code
        _course_title = request.data.get('course_title') if request.data.get('course_title') is not None else curr_instance.course_title
        _semester = request.data.get('semester') if request.data.get('semester') is not None else curr_instance.semester
        _unit = request.data.get('unit') if request.data.get('unit') is not None else curr_instance.unit
        _status = request.data.get('status') if request.data.get('status') is not None else curr_instance.status
        _level = request.data.get('level') if request.data.get('level') is not None else curr_instance.level
        data = {'programme':_prog,  'course_code':_course_code,'course_title':_course_title, 
                    'semester':_semester,'unit':_unit, 'status':_status, 'level':_level}
        serializer = CurriculumSerializer(instance = curr_instance, data=data, partial = True)
        if serializer.is_valid():
            serializer.save()
            return Response({'status':'success','message':'Record updated','data':''}, status=status.HTTP_200_OK)
        return  Response({'status':'failed','message':'Error updating record','data':serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

    # 5. Delete
    def delete(self, request, *args, **kwargs):
        '''Deletes curriculum single or for the entire programme per level and semester '''

        if request.data.get('post_type') == 'SINGLE':
            
            curr_instance = self.get_instance(request.data.get('curr_id'))
            if curr_instance is None:
                return Response({"res": "Object with Curr id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
            curr_instance.delete()
            return Response({"res": "Object deleted!"},status=status.HTTP_200_OK)


        elif  request.data.get('post_type') == 'SINGLE':
            curr_to_be_deleted = Curriculum.objects.filter(level=request.data.get('level'),semester=request.data.get('semester'), programme = Programme.objects.get(id = request.data.get('prog_id')))
            if curr_to_be_deleted is None:
                return Response({"res": "Object with Curr id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
            curr_to_be_deleted.delete()
            return Response({"res": "Object deleted!"},status=status.HTTP_200_OK)




class ManageStudentApiView(APIView):
    # add permission to check if user is authenticated
    permission_classes = [permissions.IsAuthenticated]

    def get_instance(self, query_id):
        instance = Student.objects.get(id = query_id)
        if not instance:
            return None
        return instance
   
    # 3. Retrieve
    def get(self, request, *args, **kwargs):
        curr = Student.objects.all()
        serializer = StudentSerializer(curr, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    def post(self, request, *args, **kwargs):
     
        ''' post can either be mass action from CSV file or single action'''
        try:
            if request.data.get('post_type') == 'SINGLE':
                data = {}
                serializer = StudentSerializer(data=data)
                if serializer.is_valid():
                    serializer.save()
                    return Response(serializer.data, status=status.HTTP_201_CREATED)
                return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
            
            elif request.data.get('post_type') == 'MASS':
                csv_file = request.FILES['student_upload']
                if  csv_file.name.endswith('.csv'):
                    reader = pd.read_csv(csv_file)
                    with transaction.atomic(): 
                        prog = Programme.objects.get(id = request.data.get('prog_id'))
                        bulk_curr = [Student(matric_number= row[0].upper(),surname=row[1],firstname=row[2],
                                             othername=row[3],current_level=row[4],status=row[5].upper(),email=row[6],
                                             phone=row[7],sex=row[8],birth_date=row[9],
                            programme= prog, certificate_awarded=prog.certificate_awarded_code)
                                                   for  _, row in reader.iterrows()]
                        bulk_create = Student.objects.bulk_create(bulk_curr, ignore_conflicts=True)
                    return Response({'status':'success','message':'Students created successfully!','data':'bulk_create'}, status=status.HTTP_200_OK)

                return Response({'status':'failed','message':'Kindly upload CSV file','data':''}, status=status.HTTP_400_BAD_REQUEST)
            else:
                return Response({'status':'failed','message':'Undefined request type send','data':''}, status=status.HTTP_400_BAD_REQUEST)

        except:

            return Response({'status':'failed','message':'Error creating Student from catch','data':''}, status=status.HTTP_400_BAD_REQUEST)
    
    # 4. Update
    def put(self, request, *args, **kwargs):
        '''
        Updates the Student item with given stud_id if exists
        '''
        stud_instance = self.get_instance(request.data.get('stud_id'))
        if stud_instance is None:
            return Response({"res": "Object with Student id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
       
        _prog = Programme.objects.get(id = request.data.get('prog_id')).id if request.data.get('prog_id') is not None else stud_instance.programme.id
        _matric_number = request.data.get('matric_number') if request.data.get('matric_number') is not None else stud_instance.matric_number
        _surname = request.data.get('surname') if request.data.get('surname') is not None else stud_instance.surname
        _firstname = request.data.get('firstname') if request.data.get('firstname') is not None else stud_instance.firstname
        _othername = request.data.get('othername') if request.data.get('othername') is not None else stud_instance.othername
        _current_level = request.data.get('level') if request.data.get('level') is not None else stud_instance.current_level
        _status = request.data.get('status') if request.data.get('status') is not None else stud_instance.status
        _email = request.data.get('email_edit') if request.data.get('email_edit') is not None else stud_instance.email
        _phone = request.data.get('phone_edit') if request.data.get('phone_edit') is not None else stud_instance.phone
        _sex = request.data.get('sex_edit') if request.data.get('sex_edit') is not None else stud_instance.sex
        _birth_date = request.data.get('birth_date') if request.data.get('birth_date') is not None else stud_instance.birth_date
        data = {'programme':_prog,  'matric_number':_matric_number,'surname':_surname, 
                    'firstname':_firstname,'othername':_othername, 'status':_status, 'current_level':_current_level,
                    'email':_email, 'phone':_phone, 'sex':_sex, 'birth_date':_birth_date}
        serializer = StudentSerializer(instance = stud_instance, data=data, partial = True)
        if serializer.is_valid():
            serializer.save()
            return Response({'status':'success','message':'Student record updated','data':''}, status=status.HTTP_200_OK)
        return  Response({'status':'failed','message':'Error updating student record','data':serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

    # 5. Delete
    def delete(self, request, *args, **kwargs):
        '''Deletes curriculum single or for the entire programme per level and semester '''

        if request.data.get('post_type') == 'SINGLE':
            
            curr_instance = self.get_instance(request.data.get('curr_id'))
            if curr_instance is None:
                return Response({"res": "Object with Curr id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
            curr_instance.delete()
            return Response({"res": "Object deleted!"},status=status.HTTP_200_OK)


        elif  request.data.get('post_type') == 'SINGLE':
            curr_to_be_deleted = Curriculum.objects.filter(level=request.data.get('level'),semester=request.data.get('semester'), programme = Programme.objects.get(id = request.data.get('prog_id')))
            if curr_to_be_deleted is None:
                return Response({"res": "Object with Curr id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
            curr_to_be_deleted.delete()
            return Response({"res": "Object deleted!"},status=status.HTTP_200_OK)



class ManageCourseApiView(APIView):
    # add permission to check if user is authenticated
    permission_classes = [permissions.IsAuthenticated]

    def get_instance(self, query_id):
        instance = Course.objects.get(id = query_id)
        if not instance:
            return None
        return instance
   
    # 3. Retrieve CourseSerializer
    def get(self, request, *args, **kwargs):
        curr = Course.objects.all()
        serializer = CourseSerializer(curr, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    def post(self, request, *args, **kwargs):
     
        ''' post can either be mass action from CSV file or single action'''
        try:
            if request.data.get('post_type') == 'SINGLE':
                data = {
                    'course_code':request.data.get('course_code'),'course_title':request.data.get('course_title'), 
                   'unit':request.data.get('unit'), 'status':request.data.get('status'),"last_updated_by":request.user}
                serializer = CourseSerializer(data=data)
                if serializer.is_valid():
                    serializer.save()
                    return Response({'status':'success','message':'Students created successfully!','data':'single_create'}, status=status.HTTP_200_OK)
                return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
            
            elif request.data.get('post_type') == 'MASS':
                csv_file = request.FILES['courses_upload']
                if  csv_file.name.endswith('.csv'):
                    reader = pd.read_csv(csv_file)
                    with transaction.atomic(): 
                
                        bulk_curr = [Course(
                            course_code=row[0].strip(), course_title=row[1].strip(), unit=row[2],
                            status=row[3].strip(),last_updated_by = request.user 
                            ) for  _, row in reader.iterrows()]
                        bulk_create = Course.objects.bulk_create(bulk_curr, ignore_conflicts=True)
                    return Response({'status':'success','message':'Course created successfully!','data':'bulk_create'}, status=status.HTTP_200_OK)
    
                return Response({'status':'failed','message':'Kindly upload CSV file','data':''}, status=status.HTTP_400_BAD_REQUEST)
            else:
                return Response({'status':'failed','message':'Undefined request type send','data':''}, status=status.HTTP_400_BAD_REQUEST)

        except:

            return Response({'status':'failed','message':'Error creating Course from catch','data':''}, status=status.HTTP_400_BAD_REQUEST)
    
    # 4. Update
    def put(self, request, *args, **kwargs):
        '''
        Updates the Student item with given stud_id if exists
        '''
        course_instance = self.get_instance(request.data.get('course_id'))
        if course_instance is None:
            return Response({"res": "Object with Course id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
       
        _course_code = request.data.get('course_code') if request.data.get('course_code') is not None else course_instance.course_code
        _course_title = request.data.get('course_title') if request.data.get('course_title') is not None else course_instance.course_title
        _unit = request.data.get('unit') if request.data.get('unit') is not None else course_instance.unit
        _status = request.data.get('status') if request.data.get('status') is not None else course_instance.status
        
        data =  { 'course_code':_course_code,'course_title':_course_title,  'unit':_unit, 'status':_status, "last_updated_by":request.user}
        serializer = CourseSerializer(instance = course_instance, data=data, partial = True)
        if serializer.is_valid():
            serializer.save()
            return Response({'status':'success','message':'Course record updated','data':''}, status=status.HTTP_200_OK)
        return  Response({'status':'failed','message':'Error updating student record','data':serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

    # 5. Delete
    def delete(self, request, *args, **kwargs):
        '''Deletes curriculum single or for the entire programme per level and semester '''

        if request.data.get('post_type') == 'SINGLE':
            
            curr_instance = self.get_instance(request.data.get('curr_id'))
            if curr_instance is None:
                return Response({"res": "Object with Curr id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
            curr_instance.delete()
            return Response({"res": "Object deleted!"},status=status.HTTP_200_OK)


        elif  request.data.get('post_type') == 'SINGLE':
            curr_to_be_deleted = Curriculum.objects.filter(level=request.data.get('level'),semester=request.data.get('semester'), programme = Programme.objects.get(id = request.data.get('prog_id')))
            if curr_to_be_deleted is None:
                return Response({"res": "Object with Curr id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
            curr_to_be_deleted.delete()
            return Response({"res": "Object deleted!"},status=status.HTTP_200_OK)




class ManageRegistrationApiView(APIView):
    # add permission to check if user is authenticated
    permission_classes = [permissions.IsAuthenticated]

    def get_instance(self, query_id):
        instance = Registration.objects.get(id = query_id)
        if not instance:
            return None
        return instance
   
    # 3. Retrieve
    def get(self, request, *args, **kwargs):
        curr = Registration.objects.all()
        serializer = RegistrationSerializer(curr, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    def post(self, request, *args, **kwargs):
        # reg = Registration.objects.all().last()
        # return Response({'status':'success','message': f'Registration created {reg.id}','data':''}, status=status.HTTP_201_CREATED)

        ''' post can either be mass action from CSV file or single action'''
        # try:
        if request.data.get('post_type') == 'SINGLE':
          
            data = {'matric_number_fk':Student.objects.filter(matric_number = request.data.get('matric').upper()).first(), 
                'course_code':request.data.get('course_code'),'session_id':request.data.get('session'), 
                'semester':request.data.get('semester'),'unit':request.data.get('unit'), 
                    'status':request.data.get('status'), 'level':request.data.get('level')}
            serializer = RegistrationSerializer(data=data)
            if serializer.is_valid():
                serializer.save()
                return Response({'status':'success','message':'Registration created','data':''}, status=status.HTTP_201_CREATED)
            return Response({'status':'success','message':'Error creating registration ','data':''}, status=status.HTTP_400_BAD_REQUEST)
        
        elif request.data.get('post_type') == 'MASS':
            csv_file = request.FILES['reg_upload']
            if  csv_file.name.endswith('.csv'):
                reader = pd.read_csv(csv_file)
                with transaction.atomic(): 
                    bulk_curr = [Registration(matric_number_fk= Student.objects.filter(matric_number = row[0].upper()).first(), course_code=row[1],
                                    session_id=row[2],semester=row[3], status=row[4].upper(),unit=row[5],level=row[6])
                                                for  _, row in reader.iterrows()]
                    bulk_create = Registration.objects.bulk_create(bulk_curr, ignore_conflicts=True)
                return Response({'status':'success','message':'registration created successfully!','data':'bulk_create'}, status=status.HTTP_200_OK)

            return Response({'status':'failed','message':'Kindly upload CSV file','data':''}, status=status.HTTP_400_BAD_REQUEST)
        
        elif request.data.get('post_type') == 'MASS_SCORE':
            csv_file = request.FILES['score_input']
            if  csv_file.name.endswith('.csv'):
                reader = pd.read_csv(csv_file)
                with transaction.atomic(): 
                    updated = Registration.objects.bulk_update(
                        [Registration(
                            id = Registration.objects.filter(
                                    matric_number_fk=row[0].upper(),
                                    course_code=row[1].upper(),semester=request.data.get('semester'),
                                    session_id=request.data.get('session') ).first().id,
                                        score=row[2], grade= self.get_grade_from_score(row[2]),
                                        )
                                    for  _, row in reader.iterrows()],
                                ["score","grade"], batch_size=1000)
                return Response({'status':'success','message':'Score updated successfully!','data':'bulk_update'}, status=status.HTTP_200_OK)

            return Response({'status':'failed','message':'Kindly upload CSV file','data':''}, status=status.HTTP_400_BAD_REQUEST)
        else:
            return Response({'status':'failed','message':'Undefined request type send','data':''}, status=status.HTTP_400_BAD_REQUEST)

        # except:

        #     return Response({'status':'failed','message':'Error creating registration from catch','data':''}, status=status.HTTP_400_BAD_REQUEST)
    
    # 4. Update
    def put(self, request, *args, **kwargs):
        '''
        Updates the registration item with given stud_id if exists
        '''
        reg_instance = self.get_instance(request.data.get('reg_id'))
        if reg_instance is None:
            return Response({"res": "Object with registration id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
        
        _score = request.data.get('score') if request.data.get('score') is not None else reg_instance.score
        _status = request.data.get('status_edit') if request.data.get('status_edit') is not None else reg_instance.status
        _session_edit = request.data.get('session_edit') if request.data.get('session_edit') is not None else reg_instance.session_id
        _semester_edit = request.data.get('semester_edit') if request.data.get('semester_edit') is not None else reg_instance.semester
        data = {'score':_score, 'status':_status,'semester':_semester_edit, 'session_id':_session_edit, 'grade':self.get_grade_from_score(_score)}
        serializer = RegistrationSerializer(instance = reg_instance, data=data, partial = True)
        if serializer.is_valid():
            serializer.save()
            return Response({'status':'success','message':'registration record updated','data':''}, status=status.HTTP_200_OK)
        return  Response({'status':'failed','message':'Error updating registration record','data':serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

    # 5. Delete
    def delete(self, request, *args, **kwargs):
        '''Deletes curriculum single or for the entire programme per level and semester '''

        if request.data.get('post_type') == 'SINGLE':
            
            curr_instance = self.get_instance(request.data.get('curr_id'))
            if curr_instance is None:
                return Response({"res": "Object with Curr id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
            curr_instance.delete()
            return Response({"res": "Object deleted!"},status=status.HTTP_200_OK)


        elif  request.data.get('post_type') == 'SINGLE':
            curr_to_be_deleted = Curriculum.objects.filter(level=request.data.get('level'),semester=request.data.get('semester'), programme = Programme.objects.get(id = request.data.get('prog_id')))
            if curr_to_be_deleted is None:
                return Response({"res": "Object with Curr id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
            curr_to_be_deleted.delete()
            return Response({"res": "Object deleted!"},status=status.HTTP_200_OK)



    def get_grade_from_score(self, score):
        score = int(score)
        if score >= 70 :
            return 'A'
        elif  score >= 60 and score < 70 :
            return 'B'  
        elif score >= 50 and score < 60 :
            return 'C'
        elif  score >= 45 and score < 50 :
            return 'D'
        elif  score >= 40 and score < 45 :
            return 'E'
        elif  score < 40 :
            return 'F'
            
            
            

class ManageLecturerApiView(APIView):
    # add permission to check if user is authenticated
    permission_classes = [permissions.IsAuthenticated]

    def get_instance(self, query_id):
        instance = User.objects.get(id = query_id)
        if not instance:
            return None
        return instance
   
    # 3. Retrieve
    def get(self, request, *args, **kwargs):
        users = User.objects.all()
        serializer = GetUserSerializer(users, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    def post(self, request, *args, **kwargs):
     
        ''' post can either be mass action from CSV file or single action'''
        try:
            #  'programme':Programme.objects.filter(id = request.data.get('prog_id')).first(),
            if request.data.get('post_type') == 'SINGLE':
                data = {'email':request.data.get('email'), 'password':request.data.get('password'),
                    'surname':request.data.get('surname'), 'firstname':request.data.get('firstname'), 
                    'othername':request.data.get('othername'), 'role':request.data.get('role'), 
                    'programme':Programme.objects.filter(id = request.data.get('prog_id') ).first()
                    
                    }
                createObj = User.objects.create_user(**data)
                # if createObj.save():
                return Response({'status':'success','message':'user created','data':''}, status=status.HTTP_201_CREATED)
    
                return Response({'status':'success','message':'Error creating user ','data':''}, status=status.HTTP_400_BAD_REQUEST)
            
            elif request.data.get('post_type') == 'MASS':
                csv_file = request.FILES['user_upload']
                if  csv_file.name.endswith('.csv'):
                  
                    return Response({'status':'success','message':'Feature not available','data':'bulk_create'}, status=status.HTTP_200_OK)
    
                return Response({'status':'failed','message':'Kindly upload CSV file','data':''}, status=status.HTTP_400_BAD_REQUEST)
            
            else:
                return Response({'status':'failed','message':'Undefined request type send','data':''}, status=status.HTTP_400_BAD_REQUEST)

        except:

            return Response({'status':'failed','message':'Error creating lecturer from catch','data':''}, status=status.HTTP_400_BAD_REQUEST)
    
    # 4. Update
    def put(self, request, *args, **kwargs):
        '''
        Updates the user item with given user_id if exists
        '''
       
        if request.data.get('put_type') == 'RESET_PASSWORD':
            current_password = request.data.get('password')
            new_password = request.data.get('new_password')

            # Validate the current and new passwords.
            if not current_password or not new_password:
                return  Response({'status':'failed','message':'Required parameters missing','data':''}, status=status.HTTP_400_BAD_REQUEST)
        
            # Check if the current password is valid.
            user = authenticate(email=request.user.email, password=current_password)
            if not user:
                return  Response({'status':'failed','message':'Invalid current password.','data':''}, status=status.HTTP_400_BAD_REQUEST)
              
            # Update the user's password with the new password.
            user.set_password(new_password)
            user.save()
            return Response({'status':'success','message':'Password updated','data':''}, status=status.HTTP_200_OK)
            
        user_instance = self.get_instance(request.data.get('user_id'))
      
        if user_instance is None:
            return Response({"res": "Object with user id does not exists"}, status=status.HTTP_400_BAD_REQUEST)    
        _email = request.data.get('email') if request.data.get('email') is not None else user_instance.email
        _surname = request.data.get('surname') if request.data.get('surname') is not None else user_instance.surname
        _firstname = request.data.get('firstname') if request.data.get('firstname') is not None else user_instance.firstname
        _othername = request.data.get('othername') if request.data.get('othername') is not None else user_instance.othername
        _role = request.data.get('role') if request.data.get('role') is not None else user_instance.role
        _programme = Programme.objects.filter(id = request.data.get('prog_id')).first().id
        data = {'email':_email, 'surname':_surname, 'firstname':_firstname,'othername':_othername,'role':_role,'programme':_programme}
        serializer = UserSerializer(instance = user_instance, data=data, partial = True)
        if serializer.is_valid():
            serializer.save()
            return Response({'status':'success','message':'User record updated','data':''}, status=status.HTTP_200_OK)
        return  Response({'status':'failed','message':'Error updating User record','data':serializer.errors}, status=status.HTTP_400_BAD_REQUEST)


    # 5. Delete
    def delete(self, request, *args, **kwargs):
        '''Deletes course single or for the entire programme per level and semester '''

        if request.data.get('post_type') == 'SINGLE':
            
            course_instance = self.get_instance(request.data.get('course_id'))
            if course_instance is None:
                return Response({"res": "Object with Course id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
            course_instance.delete()
            return Response({"res": "Object deleted!"},status=status.HTTP_200_OK)


        elif  request.data.get('post_type') == 'SINGLE':
            curr_to_be_deleted = Course.objects.filter()
            if curr_to_be_deleted is None:
                return Response({"res": "Object with COurse id does not exists"}, status=status.HTTP_400_BAD_REQUEST)
            curr_to_be_deleted.delete()
            return Response({"res": "Object deleted!"},status=status.HTTP_200_OK)





@login_required(login_url='index')
@api_view(['GET', 'POST'])
def submit_student_reg_score(request):

     # Parse the user agent string
    # user_agent = parse(request.META['HTTP_USER_AGENT'])
    # Extract the relevant information
    # os = user_agent.os.family
    # browser = user_agent.browser.family
    # device = user_agent.device.family
    # ip_address = ipaddress.ip_address(request.META.get('HTTP_X_FORWARDED_FOR', request.META.get('REMOTE_ADDR')))
    # now = timezone.now()
    # formatted_date = now.strftime('%Y-%m-%d')
    # formatted_time = now.strftime('%H:%M:%S')
    # date_time =  str(formatted_date) +""", """+str(formatted_time)
    # user_agent_ = """" {user_email => """+str(request.user.email)+""" BROWSER => """+str(browser)+""" IP => """+str(ip_address)+""" DEVICE => """+str(device)+""" OS => """+str(os)+""" datetime => """+date_time+"""}"""
    
    if 'course_code' in request.POST and request.POST['course_code']:
        reg_score = [{'id':key, 'score':value} for key,value in request.POST.items() if key !='course_code' 
                    and key !='myProjectTable_length' and key !='user_agent']
        updated = Registration.objects.bulk_update(
            [Registration(id= row['id'], score=row['score'], grade=get_grade_from_score(row['score']))
            for row in reg_score],
            ["score","grade"],
            batch_size=1000)
        return Response({'status':'success','message':'Records updated successfully!','data':updated}, status=status.HTTP_200_OK)
    
    return Response({'status':'failed','message':'Cant find course code','data':''}, status=status.HTTP_400_BAD_REQUEST)

       


@login_required(login_url='index')
@api_view(['POST'])
def mass_submit_student_reg_score(request):
    try:
        csv_file = request.FILES['course_file']
        if  csv_file.name.endswith('.csv'):
            reader = pd.read_csv(csv_file)
            settings = session_semester_config()
            res_data = []
            with transaction.atomic():
                for  _, row in reader.iterrows():
                    updated = Registration.objects.filter(matric_number_fk=row[0],
                    course_code= request.POST['course_code'],session_id=settings.session,semester=settings.semester_code).update(score=row[1],grade=get_grade_from_score(row[1]))
                    if updated !=1:
                        res_data.append(row[0])
            return Response({'status':'success','message':'Records updated successfully!','data':res_data}, status=status.HTTP_200_OK)

        return Response({'status':'failed','message':'Error updating rocord','data':''}, status=status.HTTP_400_BAD_REQUEST)

    except:

        return Response({'status':'failed','message':'Error updating rocord from catch','data':''}, status=status.HTTP_400_BAD_REQUEST)



