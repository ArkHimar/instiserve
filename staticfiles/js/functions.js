$(document).ready(function ($) {
  $.ajaxSetup({
    headers: {
      "X-CSRFToken": $('meta[name="csrf-token"]').attr("content"),
    },
  });
  $(document).ajaxStart($.blockUI).ajaxStop($.unblockUI);

  $(".dept").hide();
  $(".level").hide();

  $("#hod").change(function () {
    if (this.checked) {
      $(".dept").show();
      $(".prog").hide();
      $(".adviser").hide();
      $(".officer").hide();
    } else {
      $(".dept").hide();
      $(".prog").show();
      $(".adviser").show();
      $(".officer").show();
    }
  });

  $("#adviser").change(function () {
    if (this.checked) {
      $(".officer").hide();
      $(".level").show();
    } else {
      $(".officer").show();
      $(".level").hide();
    }
  });

  $("#officer").change(function () {
    if (this.checked) {
      $(".adviser").hide();
    } else {
      $(".adviser").show();
    }
  });

  $("#btnSubmitRole").click(function (e) {
    e.preventDefault();
    var formData = $("#formSubmitRole").serialize();
    console.log(formData);
    var type = "POST";
    var ajaxurl = "/user-api/role";
    $.ajax({
      type: type,
      url: ajaxurl,
      data: formData,
      dataType: "json",
      beforeSend: function () {
        $("#btnSubmitRole").html('<i class="fa fa-spinner fa-spin"></i>');
      },
      success: function (response) {
        console.log(response);
        alert(response.message);
        $("#btnSubmitRole").html("Update Role");
      },
      error: function (response) {
        console.log(response);
        $("#btnSubmitRole").html("Update Role");
        alert(response.responseJSON.message);
      },
    });
  });

  $(".approve").click(function (e) {
    e.preventDefault();
    var type = "POST";
    var ajaxurl = "/user-api/hod-role-action";
    $.ajax({
      type: type,
      url: ajaxurl,
      data: { id: $(this).data("id"), type: $(this).data("type") },
      dataType: "json",
      beforeSend: function () {
        if (confirm("Approve this User?") == false) return false;
        $(this).html('<i class="fa fa-spinner fa-spin"></i>');
      },
      success: function (response) {
        console.log(response);
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        $(this).html("Approve");
        alert(response.responseJSON.message);
      },
    });
    e.stopImmediatePropagation();
  });

  $(".disapprove").click(function (e) {
    e.preventDefault();
    var type = "POST";
    var ajaxurl = "/user-api/hod-role-action";
    $.ajax({
      type: type,
      url: ajaxurl,
      data: { id: $(this).data("id"), type: $(this).data("type") },
      dataType: "json",
      beforeSend: function () {
        if (confirm("Disapprove this User?") == false) return false;
        $(this).html('<i class="fa fa-spinner fa-spin"></i>');
      },
      success: function (response) {
        console.log(response);
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        $(this).html("Disapprove");
        alert(response.responseJSON.message);
      },
    });
    e.stopImmediatePropagation();
  });
  
  $("#btnAddCourse").click(function (e) {
    e.preventDefault();
    var formData = $("#addCourseForm").serialize();
    if (formData === null || formData == "") return false;
    console.log(formData);
    var type = "POST";
    var ajaxurl = "/user-api/course-list";
    $.ajax({
      type: type,
      url: ajaxurl,
      data: formData,
      dataType: "json",
      beforeSend: function () {
        $("#btnAddCourse").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btnAddCourse").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        alert(response.message);
        $("#btnAddCourse").html("Submit");
        $("#btnAddCourse").prop("disabled", false);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        $("#btnAddCourse").html("Submit");
        $("#btnAddCourse").prop("disabled", false);
        alert(response.responseJSON.message);
      },
    });
  });

  $("#_btnScoreInput").click(function () {
    $("#inputScoreForm").validate({
      submitHandler: submitInputScoreForm,
    });

    function submitInputScoreForm(e) {
      var table = $("#inputScoreTable").DataTable();
      var formData = $("#inputScoreForm").serialize();
      console.log(formData);
      var type = "POST";
      var ajaxurl = "/ug/api/submit-student-reg-score";

      $.ajax({
        type: type,
        url: ajaxurl,
        data: formData,
        dataType: "json",
        beforeSend: function () {
          $("#btnScoreInput").html('<i class="fa fa-spinner fa-spin"></i>');
          $("#btnScoreInput").prop("disabled", true);
        },
        success: function (response) {
          console.log(response);
          alert(response.message);
          $("#btnScoreInput").html("Submit");
          $("#btnScoreInput").prop("disabled", false);
        },
        error: function (response) {
          console.log(response);
          $("#btnScoreInput").html("Submit");
          $("#btnScoreInput").prop("disabled", false);
          alert(response.responseJSON.message);
        },
      });
    }
  });

  $(".scoreTable").on("focusout", ".score", function () {
    if ($(this).val() > 100) {
      alert("No scores above 100");
      $(this).val("100");
    }
    const id = $(this).data("id");
    const score = $(this).val();
    const grade = getGrade(score);
    //const tr = $(this).closest("tr");
    //const current_row = tr.index() + 1;
    $("#" + id).val(grade);
  });

  const getGrade = (score) => {
    if (score >= 70) {
      return "A";
    } else if (score < 70 && score > 59) {
      return "B";
    } else if (score < 60 && score > 49) {
      return "C";
    } else if (score < 50 && score > 44) {
      return "D";
    } else if (score < 45 && score > 39) {
      return "E";
    } else {
      return "F";
    }
  };

  $(".view_course").click(function (e) {
    $("#viewCourse").modal("show");
    $(".show_courses").html("");
    const email = $(this).data("email");
    $("#lec_email").html(email);
    $("#email").val(email);
    $.ajax({
      url: "/user-api/get-lecturer-courses-in-semester",
      method: "POST",
      async: false,
      data: { email: email },
      success: function (response) {
        console.log(response);
        $.map(response.data, function (obj) {
          $(".show_courses").append(
            `<input name="courses[]" value= "${obj.id}" type="checkbox" required/> ` +
              obj.course_code +
              "<br />"
          );
        });
      },
    });
    e.stopImmediatePropagation();
  });

  $("#btnApproveCourse").click(function (e) {
    e.preventDefault();
    var formData = $("#formApproveCourse").serialize();
    console.log(formData);
    var type = "POST";
    var ajaxurl = "/user-api/approve-disapprove-user-courses-in-semester";
    $.ajax({
      type: type,
      url: ajaxurl,
      data: formData,
      async: false,
      dataType: "json",
      beforeSend: function () {
        $("#btnApproveCourse").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btnApproveCourse").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btnApproveCourse").prop("disabled", false);
        $("#btnApproveCourse").html("Approve");
      },
    });
    e.stopImmediatePropagation();
  });

  $("#inputScoreForm").on("submit", function (e) {
    var table = $("#myProjectTable").DataTable();
    var form = this;
    var params = table.$("input").serializeArray();
    const user_agent = navigator.userAgent;
    $("#user_agent").val(user_agent);
    console.log(user_agent);
    e.preventDefault();

    $.each(params, function () {
      if (!$.contains(document, form[this.name])) {
        $(form).append(
          $("<input>")
            .attr("type", "hidden")
            .attr("name", this.name)
            .val(this.value)
        );
      }
    });
    //$("#example-console-form").text($(form).serialize());
    var mydata = $(form).serialize();
    console.log(mydata);
    //$('input[type="hidden"]', form).remove();
    var type = "POST";
    var ajaxurl = "/user-api/submit-score";
    $.ajax({
      type: type,
      url: ajaxurl,
      data: mydata,
      dataType: "json",
      beforeSend: function () {
        $("#btnScoreInput").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btnScoreInput").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        alert(response.message);
        $("#btnScoreInput").html("Submit");
        $("#btnScoreInput").prop("disabled", false);
      },
      error: function (response) {
        console.log(response);
        $("#btnScoreInput").html("Submit");
        $("#btnScoreInput").prop("disabled", false);
        alert(response.responseJSON.message);
      },
    });
  });

  $("#massUploadForm").on("submit", function (e) {
    e.preventDefault();
    const course = $("input[name=course_code]").val();
    //const user_agent = navigator.userAgent;
    //$("#user_agent").val(user_agent);
    const formData = new FormData(this);
    formData.append("course_code", course);
    $.ajax({
      type: "POST",
      url: "user-api/submit-score-mass",
      data: formData,
      dataType: "json",
      contentType: false,
      cache: false,
      processData: false,
      beforeSend: function () {
        $("#btnMassUpload").html('<i class="fa fa-spinner fa-spin"></i>');
      },
      success: function (response) {
        console.log(response);
        $("#btnMassUpload").html("Upload");
        alert(response.message);
        location.reload()
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btnMassUpload").html("Upload");
      },
    });
    e.stopImmediatePropagation()
  });

  $("#btn_add_course").click(function (e) {
    e.preventDefault();
    var formData = $("#form_add_course").serialize();
    console.log(formData);
    var type = "POST";
    var ajaxurl = "/user-api/course";
    $.ajax({
      type: type,
      url: ajaxurl,
      data: formData,
      async: false,
      dataType: "json",
      beforeSend: function () {
        $("#btn_add_course").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btn_add_course").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btn_add_course").prop("disabled", false);
        $("#btn_add_course").html("Create");
      },
    });
    e.stopImmediatePropagation();
  });

  $("#form_course_upload").on("submit", function (e) {
    e.preventDefault();
    const formData = new FormData(this);
    $.ajax({
      type: "POST",
      url: "/user-api/course",
      data: formData,
      dataType: "json",
      contentType: false,
      cache: false,
      processData: false,
      beforeSend: function () {
        $("#btn_course_upload").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btn_course_upload").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        $("#btn_course_upload").html("Upload");
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btn_course_upload").html("Upload");
        $("#btn_course_upload").prop("disabled", false);
      },
    });
  });

  $("#form_add_curriculum").on("submit", function (e) {
    e.preventDefault();
    const programme = $("input[name=prog_id]").val();
    const formData = new FormData(this);
    $.ajax({
      type: "POST",
      url: "/user-api/curriculum",
      data: formData,
      dataType: "json",
      contentType: false,
      cache: false,
      processData: false,
      beforeSend: function () {
        $("#btn_add_curriculum").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btn_add_curriculum").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        $("#btn_add_curriculum").html("Upload");
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btn_add_curriculum").html("Upload");
        $("#btn_add_curriculum").prop("disabled", false);
      },
    });
    e.stopImmediatePropagation();
  });

  $("#btn_add_student").click(function (e) {
    e.preventDefault();
    var formData = $("#form_add_student").serialize();
    console.log(formData);
    var type = "POST";
    var ajaxurl = "";
    $.ajax({
      type: type,
      url: ajaxurl,
      data: formData,
      async: false,
      dataType: "json",
      beforeSend: function () {
        $("#btn_add_student").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btn_add_student").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btn_add_student").prop("disabled", false);
        $("#btn_add_student").html("Create");
      },
    });
    e.stopImmediatePropagation();
  });

  $("#form_student_upload").on("submit", function (e) {
    e.preventDefault();
    const formData = new FormData(this);
    $.ajax({
      type: "POST",
      url: "/user-api/student",
      data: formData,
      dataType: "json",
      contentType: false,
      cache: false,
      processData: false,
      beforeSend: function () {
        $("#btn_student_upload").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btn_student_upload").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        $("#btn_student_upload").html("Upload");
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btn_student_upload").html("Upload");
        $("#btn_student_upload").prop("disabled", false);
      },
    });
    e.stopImmediatePropagation();
  });

  $("#btn_add_reg").click(function (e) {
    e.preventDefault();
    var formData = $("#form_add_reg").serialize();
    console.log(formData);
    var type = "POST";
    $.ajax({
      type: type,
      url: '/user-api/registration',
      data: formData,
      async: false,
      dataType: "json",
      beforeSend: function () {
        $("#btn_add_reg").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btn_add_reg").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btn_add_reg").prop("disabled", false);
        $("#btn_add_reg").html("Create");
      },
    });
    e.stopImmediatePropagation();
  });

  $("#form_reg_upload").on("submit", function (e) {
    e.preventDefault();
    const formData = new FormData(this);
    $.ajax({
      type: "POST",
      url: "/user-api/registration",
      data: formData,
      dataType: "json",
      contentType: false,
      cache: false,
      processData: false,
      beforeSend: function () {
        $("#btn_reg_upload").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btn_reg_upload").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        $("#btn_reg_upload").html("Upload");
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btn_reg_upload").html("Upload");
        $("#btn_reg_upload").prop("disabled", false);
      },
    });
  });

  $(".edit_course").click(function () {
    $("#edit_courses").modal("show");
    $("#course_title_edit").val($(this).data("course_title"));
    $("#course_id").val($(this).data("course_id"));
    $("#course_code_edit").val($(this).data("course_code"));
    $("#unit_edit").val($(this).data("unit"));
    $("#status_edit").val($(this).data("status"));
    $("#btn_edit_course").click(function (e) {
      e.preventDefault();
      var formData = $("#form_edit_course").serialize();
      console.log(formData);
      var type = "PUT";
      var ajaxurl = "/user-api/course";
      $.ajax({
        type: type,
        url: ajaxurl,
        data: formData,
        async: false,
        dataType: "json",
        beforeSend: function () {
          $("#btn_edit_course").html('<i class="fa fa-spinner fa-spin"></i>');
          $("#btn_edit_course").prop("disabled", true);
        },
        success: function (response) {
          console.log(response);
          alert(response.message);
          location.reload();
        },
        error: function (response) {
          console.log(response);
          alert(response.responseJSON.message);
          $("#btn_edit_course").prop("disabled", false);
          $("#btn_edit_course").html("Update");
        },
      });
      e.stopImmediatePropagation();
    });
  });

  $(".edit_curr").click(function () {
    $("#edit_curriculum").modal("show");
    $("#curr_id").val($(this).data("curr_id"));
    $("#course_code").val($(this).data("course_code"));
    $("#programme_edit").val($(this).data("prog_edit"));
    $("#level").val($(this).data("level"));
    $("#semester").val($(this).data("semester"));
    $("#status").val($(this).data("status"));
    console.log($(this).data("programme_edit"))
    $("#btn_edit_curriculum").click(function (e) {
      e.preventDefault();
      var formData = $("#form_edit_curriculum").serialize();
      console.log(formData);
      var type = "PUT";
      var ajaxurl = "/user-api/curriculum";
      $.ajax({
        type: type,
        url: ajaxurl,
        data: formData,
        async: false,
        dataType: "json",
        beforeSend: function () {
          $("#btn_edit_curriculum").html(
            '<i class="fa fa-spinner fa-spin"></i>'
          );
          $("#btn_edit_curriculum").prop("disabled", true);
        },
        success: function (response) {
          console.log(response);
          alert(response.message);
          location.reload();
        },
        error: function (response) {
          console.log(response);
          alert(response.responseJSON.message);
          $("#btn_edit_curriculum").prop("disabled", false);
          $("#btn_edit_curriculum").html("Update");
        },
      });
      e.stopImmediatePropagation();
    });
  });

  $(".edit_reg").click(function () {
    $("#edit_registration").modal("show");
    $("#reg_id").val($(this).data("reg_id"));
    $("#matric_edit").val($(this).data("matric_number"));
    $("#course_code_edit").val($(this).data("course_code"));
    $("#score").val($(this).data("score"));
    $("#status_edit").val($(this).data("status_edit"));
    $("#semester_edit").val($(this).data("semester_edit"));
    $("#session_edit").val($(this).data("session_edit"));
    $("#btn_edit_reg").click(function (e) {
      e.preventDefault();
      var formData = $("#form_edit_reg").serialize();
      console.log(formData);
      var type = "PUT";
      $.ajax({
        type: type,
        url: '/user-api/registration',
        data: formData,
        async: false,
        dataType: "json",
        beforeSend: function () {
          $("#btn_edit_reg").html('<i class="fa fa-spinner fa-spin"></i>');
          $("#btn_edit_reg").prop("disabled", true);
        },
        success: function (response) {
          console.log(response);
          alert(response.message);
          location.reload();
        },
        error: function (response) {
          console.log(response);
          alert(response.responseJSON.message);
          $("#btn_edit_reg").prop("disabled", false);
          $("#btn_edit_reg").html("Update");
        },
      });
      e.stopImmediatePropagation();
    });
  });

  $(".edit_stud").click(function () {
    $("#edit_students").modal("show");
    $("#stud_id").val($(this).data("stud_id"));
    $("#matric_number").val($(this).data("matric"));
    $("#surname").val($(this).data("surname"));
    $("#firstname").val($(this).data("firstname"));
    $("#othername").val($(this).data("othername"));
    $("#email_edit").val($(this).data("email_edit"));
    $("#phone_edit").val($(this).data("phone_edit"));
    $("#sex_edit").val($(this).data("sex_edit"));
    $("#level").val($(this).data("level"));
    $("#programme").val($(this).data("programme"));
    $("#btn_edit_student").click(function (e) {
      e.preventDefault();
      var formData = $("#form_edit_student").serialize();
      console.log(formData);
      var type = "PUT";
      var ajaxurl = "/user-api/student";
      $.ajax({
        type: type,
        url: ajaxurl,
        data: formData,
        async: false,
        dataType: "json",
        beforeSend: function () {
          $("#btn_edit_student").html('<i class="fa fa-spinner fa-spin"></i>');
          $("#btn_edit_student").prop("disabled", true);
        },
        success: function (response) {
          console.log(response);
          alert(response.message);
          location.reload();
        },
        error: function (response) {
          console.log(response);
          alert(response.responseJSON.message);
          $("#btn_edit_student").prop("disabled", false);
          $("#btn_edit_student").html("Update");
        },
      });
      e.stopImmediatePropagation();
    });
  });

  $("#form_upload_score").on("submit", function (e) {
    e.preventDefault();
    const formData = new FormData(this);
    $.ajax({
      type: "POST",
      url: "/user-api/registration",
      data: formData,
      dataType: "json",
      contentType: false,
      cache: false,
      processData: false,
      beforeSend: function () {
        $("#btn_upload_score").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btn_upload_score").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        $("#btn_upload_score").html("Upload");
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btn_upload_score").html("Upload");
        $("#btn_upload_score").prop("disabled", false);
      },
    });
  });
  $(".edit_lect").click(function () {
    $("#edit_lecturer").modal("show");
    $("#surname_edit").val($(this).data("surname"));
    $("#firstname_edit").val($(this).data("firstname"));
    $("#othername_edit").val($(this).data("othername"));
    $("#role_edit").val($(this).data("role"));
    $("#prog_edit").val($(this).data("prog"));
    $("#userid").val($(this).data("userid"));
    $("#btn_edit_lecturer").click(function (e) {
      e.preventDefault();
      var formData = $("#form_edit_lecturer").serialize();
      console.log(formData);
      var type = "PUT";
      var ajaxurl = "/user-api/lecturer";
      $.ajax({
        type: type,
        url: ajaxurl,
        data: formData,
        async: false,
        dataType: "json",
        beforeSend: function () {
          $("#btn_edit_lecturer").html('<i class="fa fa-spinner fa-spin"></i>');
          $("#btn_edit_lecturer").prop("disabled", true);
        },
        success: function (response) {
          console.log(response);
          alert(response.message);
          location.reload();
        },
        error: function (response) {
          console.log(response);
          alert(response.responseJSON.message);
          $("#btn_edit_lecturer").prop("disabled", false);
          $("#btn_edit_lecturer").html("Update");
        },
      });
      e.stopImmediatePropagation();
    });
  });
  
  $("#btn_add_lecturer").click(function (e) {
    e.preventDefault();
    var formData = $("#form_add_lecturer").serialize();
    console.log(formData);
    var type = "POST";
    var ajaxurl = "/user-api/lecturer";
    $.ajax({
      type: type,
      url: ajaxurl,
      data: formData,
      async: false,
      dataType: "json",
      beforeSend: function () {
        $("#btn_add_lecturer").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btn_add_lecturer").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btn_add_lecturer").prop("disabled", false);
        $("#btn_add_lecturer").html("Create");
      },
    });
    e.stopImmediatePropagation();
  });

  $("#form_lecturer_upload").on("submit", function (e) {
    e.preventDefault();
    const formData = new FormData(this);
    $.ajax({
      type: "POST",
      url: "/user-api/lecturer",
      data: formData,
      dataType: "json",
      contentType: false,
      cache: false,
      processData: false,
      beforeSend: function () {
        $("#btn_lecturer_upload").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btn_lecturer_upload").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        $("#btn_lecturer_upload").html("Upload");
        alert(response.message);
        location.reload();
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btn_lecturer_upload").html("Upload");
        $("#btn_lecturer_upload").prop("disabled", false);
      },
    });
  });
  
  $("#btnChangePassword").click(function (e) {
    e.preventDefault();
    var formData = $("#passwordChangeForm").serialize();
    console.log(formData);
    var type = "PUT";
    var ajaxurl = "/user-api/lecturer";
    $.ajax({
      type: type,
      url: ajaxurl,
      data: formData,
      async: false,
      dataType: "json",
      beforeSend: function () {
        $("#btnChangePassword").html('<i class="fa fa-spinner fa-spin"></i>');
        $("#btnChangePassword").prop("disabled", true);
      },
      success: function (response) {
        console.log(response);
        alert(response.message);
        $("#btnChangePassword").prop("disabled", false);
        $("#btnChangePassword").html("Submit");
      },
      error: function (response) {
        console.log(response);
        alert(response.responseJSON.message);
        $("#btnChangePassword").prop("disabled", false);
        $("#btnChangePassword").html("Submit");
      },
    });
    e.stopImmediatePropagation();
  });
});
