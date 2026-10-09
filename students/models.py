from django.db import models
from django.core.exceptions import NON_FIELD_ERRORS, ValidationError
from django.utils.translation import gettext as _



class Faculty(models.Model):
    faculty = models.CharField(max_length=191, null=False, blank=False)
    last_updated_by_old = models.CharField(max_length=191, null=False, blank=False,default=' ')
    last_updated_by_new = models.ForeignKey('users.User',to_field='email', on_delete=models.RESTRICT, null=True, blank=False, related_name='faculty_user_related')
    deleted = models.CharField(max_length=1, default='N',null=True, blank=True)
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = "faculties"

    def __str__(self) -> str:
        return self.faculty
    
    def save(self, *args, **kwargs):
        self.faculty.upper()
        super(Faculty, self).save(*args, *kwargs)




class Department(models.Model):
    department = models.CharField(max_length=50, null=False, blank=False)
    faculty = models.ForeignKey(Faculty, on_delete=models.RESTRICT)
    last_updated_by = models.ForeignKey('users.User',to_field='email', on_delete=models.RESTRICT, null=True, blank=True, related_name='department_user_related')
    deleted = models.CharField(max_length=1, default='N',null=True, blank=True)
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = "departments"

    def __str__(self) -> str:
        return self.department
        
    def save(self, *args, **kwargs):
        self.department.upper()
        super(Department, self).save(*args, *kwargs)




class Programme(models.Model):
    DELETED_CHOICES = [('N','NO'),('Y','YES')] 
    programme = models.CharField(max_length=191, )
    programme_code = models.CharField(max_length=5,null=True, blank=True )
    department = models.ForeignKey(Department, on_delete=models.RESTRICT,null=True, blank=True)
    certificate_awarded_code = models.CharField(max_length=45, )
    certificate_awarded_title = models.CharField(max_length=191, )
    number_of_courses_for_this_prog = models.IntegerField(null=True, blank=True)
    programme_duration = models.CharField(max_length=50,null=True, blank=True)
    last_updated_by =  models.ForeignKey('users.User',to_field='email', on_delete=models.RESTRICT, 
                                         related_name='programme_user_related')
    deleted = models.CharField(max_length=1,choices=DELETED_CHOICES, default=DELETED_CHOICES[0][0])
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = "programmes"
        unique_together = ('programme','certificate_awarded_code') 

    def __str__(self) -> str:
         return "{} ({}) ".format(self.programme, self.certificate_awarded_code)
    
    def save(self, *args, **kwargs):
        self.programme.upper()
        self.certificate_awarded_code.upper()
        self.certificate_awarded_title.upper()
        super(Programme, self).save(*args, *kwargs)






# class CourseManager(models.Manager):
#     def get_current_courses_instance(self):
#         all_courses = Course.objects.all().order_by("-unit_id")
#         all_current_instance = []
#         all_duplicate_instance = set()
#         for instance in all_courses:
#             if instance.course_code not in  all_duplicate_instance:
#                 all_current_instance.append(instance)
#                 all_duplicate_instance.add(instance.course_code)
#         return all_current_instance


class Course(models.Model):
    course_code	= models.CharField(max_length=45, null=False,blank=False)
    course_title = models.CharField(max_length=191,null=True,blank=True)
    unit	= models.IntegerField(null=True,blank=True)
    status = models.CharField(max_length=20,null=True,blank=True)
    last_updated_by = models.ForeignKey('users.User',to_field='email', on_delete=models.RESTRICT,related_name='ug_course_user_related',null=True,blank=True)
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = "courses"

    def __str__(self) -> str:
        return self.course_code

# truncate table curriculum restart identity;
class Curriculum(models.Model):

    REGISTER_FLAG = [('N','NO'),('Y','YES')] 
    SEMESTER = [("1", 'FIRST SEMESTER'),("2", 'SECOND SEMESTER'),( "3", 'THIRD SEMESTER' )] 
    DELETED_CHOICES = [('N','NO'),('Y','YES')] 
    # programme =models.CharField(max_length=200, null=False, blank=False)
    programme = models.ForeignKey(Programme, on_delete=models.RESTRICT, 
                                  related_name='curriculum_programme_related',to_field='id')
    course_code = models.CharField(max_length=15, null=False, blank=False)
    course_title = models.CharField(max_length=200, null=True, blank=True)
    semester = models.CharField(max_length=1, choices=SEMESTER, default=SEMESTER[0][0], null=True, blank=True)
    unit = models.IntegerField(null=True, blank=True)
    status = models.CharField(max_length=10, null=True, blank=True)
    level = models.CharField(max_length=10, null=True, blank=True)
    faculty = models.CharField(max_length=150,null=True, blank=True) #the faculty the course belongs to
    register_flag = models.CharField(max_length=2, choices=REGISTER_FLAG, default=REGISTER_FLAG[0][0], null=True, blank=True)
    deleted = models.CharField(max_length=1,choices=DELETED_CHOICES, default=DELETED_CHOICES[0][0])
    last_updated_by = models.ForeignKey('users.User',to_field='email', on_delete=models.RESTRICT, related_name='curriculum_user_related',null=True,blank=True)
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = "curriculum"
        unique_together = ('programme', 'course_code') 

    def save(self, *args, **kwargs):
        if 'request' in kwargs and self.last_updated_by_new is None:
            request = kwargs.pop('request')
            self.last_updated_by_new= request.user
        super(Curriculum, self).save(*args, *kwargs)

    # def clean(self):
    #     check_course = Course.objects.filter(course_code = self.course_code).first()
    #     if check_course is None:
    #         raise ValidationError({'course_code': _('Course Code must be contained in the Course table!!')})


    def __str__(self) -> str:
        return f"{self.programme} {self.course_code}"



class Student(models.Model):
   
    DELETED_CHOICES = [('N','NO'),('Y','YES')] 
    STATUS_CHOICES = [('CURRENT','CURRENT'),('GRADUATED','GRADUATED')]
    matric_number = models.CharField(max_length=50, null=False,blank=False,unique=True)
    surname = models.CharField(max_length=191,null=True,blank=True)
    firstname = models.CharField(max_length=191,null=True,blank=True)
    othername = models.CharField(max_length=191,null=True,blank=True)
    email = models.CharField(max_length=191,null=True,blank=True)
    phone = models.CharField(max_length=191,null=True,blank=True)
    status = models.CharField(max_length=45,choices=STATUS_CHOICES, default=STATUS_CHOICES[0][0])
    current_level = models.CharField(max_length=50,null=True,blank=True, default='100')
    sex = models.CharField(max_length=1,null=True,blank=True)
    birth_date = models.CharField(max_length=50,null=True,blank=True)
    address = models.TextField(null=True,blank=True)
    lga = models.CharField(max_length=191,null=True,blank=True)	
    state_origin = models.CharField(max_length=50,null=True,blank=True)
    country = models.CharField(max_length=50,null=True,blank=True)
    certificate_awarded = models.CharField(max_length=50,null=True,blank=True)
    # programme =models.CharField(max_length=200, null=False, blank=False)
    programme = models.ForeignKey(Programme, on_delete=models.RESTRICT, 
                                  related_name='student_programme_related',to_field='id')
    school = models.CharField(max_length=50,null=True,blank=True, default='UNDERGRADUATE')
    city_resident = models.CharField(max_length=100,null=True,blank=True)
    state_resident = models.CharField(max_length=100,null=True,blank=True)
    matric_date = models.CharField(max_length=50,null=True,blank=True)
    graduation_date = models.CharField(max_length=50,null=True,blank=True)
    deleted = models.CharField(max_length=1, choices=DELETED_CHOICES , default=DELETED_CHOICES[0][0])
    # last_updated_by = models.ForeignKey('users.User',to_field='email', on_delete=models.RESTRICT, related_name='student_user_related',null=True,blank=True)
    # created = models.DateTimeField(auto_now_add=True)
    # updated = models.DateTimeField(auto_now=True)


    class Meta:
        db_table = "students"
        # unique_together = ('matric_number_fk','session_id','course_code') 

    def __str__(self) -> str:
        return f"{self.matric_number}"




class Registration(models.Model):
    DELETED_CHOICES = [('N','NO'),('Y','YES')] 
    # matric_number_fk = models.CharField(max_length=191)
    matric_number_fk = models.ForeignKey(Student,to_field='matric_number', related_name='reg_student_related', 
                                         on_delete=models.RESTRICT, blank=True, null=True)
    semester = models.CharField(max_length=1, blank=True, null=True)
    session_id = models.CharField(max_length=10, blank=False, null=False)
    course_code = models.CharField(max_length=8, blank=False, null=False)
    status = models.CharField(max_length=1, blank=True, null=True)
    unit = models.CharField(max_length=1, default=0, blank=True, null=True)
    score = models.IntegerField(blank=False, null=False, default=-1)
    grade = models.CharField(max_length=1, blank=True, null=True)
    remarks = models.CharField(max_length=45, blank=True, null=True)
    faculty = models.CharField(max_length=150,null=True, blank=True) #the faculty the course belongs to
    level = models.CharField(max_length=3, blank=True, null=True)
    deleted = models.CharField(max_length=1,choices=DELETED_CHOICES, default=DELETED_CHOICES[0][0])
    satisfied = models.CharField(max_length=5,blank=True, null=True)
    record_status = models.CharField(max_length=5,blank=True, null=True, default='OFF') #ON/OFF
    last_updated_by= models.ForeignKey('users.User',to_field='email', on_delete=models.RESTRICT,
                                        related_name='registration_user_related', blank=True, null=True)
    last_score_change_by_ip = models.TextField(blank=False, null=False, default='default')
    score_history = models.TextField(blank=False, null=False, default='default')
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = "registrations"
        unique_together = ('matric_number_fk','semester','session_id','course_code') 

    def __str__(self) -> str:
        return f"{self.matric_number_fk}  {self.session_id}"




class OutstandException(models.Model):
    # matric_number = models.ForeignKey(Student, on_delete=models.RESTRICT, related_name='ug_outExc_student_related',null=True,blank=True)
    # course_code = models.ForeignKey(Course, on_delete=models.RESTRICT, related_name='ug_outExc_student_related',null=True,blank=True)
    matric_number_fk = models.ForeignKey(Student,to_field='matric_number', related_name='oustd_student_related', 
                                         on_delete=models.RESTRICT, blank=True, null=True)
    course_code = models.CharField(max_length=30, null=True,blank=True)
    last_updated_by = models.CharField(max_length=30, null=True,blank=True)
    last_updated_date = models.CharField(max_length=30, null=True,blank=True)
    deleted = models.CharField(max_length=1, null=True,blank=True)
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "outstanding_exception"
        unique_together = ('matric_number_fk','course_code') 

    def __str__(self) -> str:
        return f"{self.matric_number_fk}  {self.course_code}"

    