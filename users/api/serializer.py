from rest_framework import serializers
from rest_framework.fields import CurrentUserDefault

from students.models import (Programme,Curriculum,Student,Registration,OutstandException,Course) 
from users.models import (User,LecturerCourse)


class ProgrammeSerializer(serializers.ModelSerializer):

    class Meta:
        model = Programme
        fields = "__all__"



class CourseSerializer(serializers.ModelSerializer):

    class Meta:
        model = Course
        fields = "__all__"
        
        
class CurriculumSerializer(serializers.ModelSerializer):

    class Meta:
        model = Curriculum
        fields = "__all__"

        
class StudentSerializer(serializers.ModelSerializer):

    class Meta:
        model = Student
        fields = "__all__"


class RegistrationSerializer(serializers.ModelSerializer):

    class Meta:
        model = Registration
        fields = "__all__"

# class CourseSerializer(serializers.ModelSerializer):

#     class Meta:
#         model = Course
#         fields = "__all__"


class UserSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = "__all__"
        
        
class GetUserSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = ["last_login","email","role","surname","firstname","othername","is_active","otp",
                                       "programme","department","faculty","semester_session","created", "updated"]
                                       

class LecturerCourseSerializer(serializers.ModelSerializer):
    class Meta:
        model = LecturerCourse
        fields = ['course_code','lecturer','settings']
        # read_only_fields = ['lecturer']
    
    def validate(self, data):
        if len(data['course_code']) != 7 or Course.objects.filter(course_code=data['course_code']).first() == None :
            raise serializers.ValidationError('Invalid course code supplied!')
        return data
    def create(self, validated_data):
       
        return LecturerCourse.objects.create(**validated_data)

    def update(self, instance, validated_data):
        pass

