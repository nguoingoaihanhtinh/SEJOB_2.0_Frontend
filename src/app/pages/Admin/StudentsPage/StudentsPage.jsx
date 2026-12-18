import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MoreVertical, Eye, Edit, UserX, UserCheck, FileSpreadsheet } from 'lucide-react';
import StudentImportModal from './partials/StudentImportModal';
import {
  Button,
  Input,
  Badge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui";
import { useDispatch, useSelector } from 'react-redux';
import { getStudents } from '../../../modules';
import { Avatar } from '@mui/material';
import { Input as AntInput, Modal, Pagination, Select, Switch, notification } from 'antd';
import { userApi } from '../../../../api';

const SEARCH_DEBOUNCE_MS = 400;

const EMPTY_FORM = { first_name: '', last_name: '', phone_number: '', location: '', open_for_opportunities: false };

export default function StudentsPage() {
  const dispatch = useDispatch();
  const [searchQuery, setSearchQuery] = useState('');
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | true | false (users.is_active)
  const [opportunityFilter, setOpportunityFilter] = useState('all'); // all | on | off
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const [editing, setEditing] = useState(null); // student being edited
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const students = useSelector((state) => state.students.students);
  const pagination = useSelector((state) => state.students.pagination);

  // Search on the server after the admin stops typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      setKeyword(searchQuery.trim());
      setCurrentPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadStudents = () =>
    dispatch(
      getStudents({
        page: currentPage,
        limit: pageSize,
        keyword: keyword || undefined,
        is_active: statusFilter === 'all' ? undefined : statusFilter,
        opportunity: opportunityFilter === 'all' ? undefined : opportunityFilter,
      })
    );

  useEffect(() => {
    loadStudents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, pageSize, keyword, statusFilter, opportunityFilter]);

  const openEdit = (student) => {
    setEditing(student);
    setForm({
      first_name: student.users?.first_name || '',
      last_name: student.users?.last_name || '',
      phone_number: student.phone_number || '',
      location: student.location || '',
      open_for_opportunities: student.open_for_opportunities === true,
    });
  };

  const saveEdit = async () => {
    if (!editing) return;
    if (!form.first_name.trim() || !form.last_name.trim()) {
      notification.warning({ message: 'First and last name are required', placement: 'topRight' });
      return;
    }
    setSaving(true);
    try {
      // Unset fields are ignored by the BE, so this does not clear the rest of the profile.
      await userApi.updateUser(editing.user_id, {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        student_info: {
          phone_number: form.phone_number.trim() || undefined,
          location: form.location.trim() || undefined,
          open_for_opportunities: form.open_for_opportunities,
        },
      });
      notification.success({ message: 'Student updated', placement: 'topRight' });
      setEditing(null);
      loadStudents();
    } catch (error) {
      notification.error({
        message: 'Could not update the student',
        description: error.response?.data?.message || error.message,
        placement: 'topRight',
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = (student) => {
    const isActive = student.users?.is_active;
    const name = `${student.users?.first_name || ''} ${student.users?.last_name || ''}`.trim();
    Modal.confirm({
      title: isActive ? `Deactivate ${name}?` : `Activate ${name}?`,
      content: isActive
        ? 'The student can no longer sign in and is hidden from employers. Their data is kept and you can activate them again.'
        : 'The student can sign in again.',
      okText: isActive ? 'Deactivate' : 'Activate',
      okButtonProps: isActive ? { danger: true } : undefined,
      onOk: async () => {
        try {
          if (isActive) await userApi.deleteUser(student.user_id);
          else await userApi.activeUser(student.user_id);
          notification.success({ message: isActive ? 'Student deactivated' : 'Student activated', placement: 'topRight' });
          loadStudents();
        } catch (error) {
          notification.error({
            message: 'Action failed',
            description: error.response?.data?.message || error.message,
            placement: 'topRight',
          });
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-gray-900 mb-1 font-semibold">Student Management</h3>
          <p className="text-gray-600">Manage student profiles, CVs, and portfolios</p>
        </div>
        <Button
          onClick={() => setIsImportOpen(true)}
          className="cursor-pointer bg-primary/90 hover:bg-primary text-white hover:scale-105 rounded-lg transition-all"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Import from Excel
        </Button>
      </div>

      <div className="bg-white rounded-lg border border-gray-200">
        <div className="p-4 border-b border-gray-200">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setCurrentPage(1);
              }}
              className="min-w-40"
              options={[
                { value: 'all', label: 'All accounts' },
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
            />
            <Select
              value={opportunityFilter}
              onChange={(v) => {
                setOpportunityFilter(v);
                setCurrentPage(1);
              }}
              className="min-w-52"
              options={[
                { value: 'all', label: 'Any job-seeking status' },
                { value: 'on', label: 'Open to opportunities' },
                { value: 'off', label: 'Not open to opportunities' },
              ]}
            />
          </div>
        </div>

        <div className="px-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="text-center">Phone</TableHead>
                <TableHead className="text-center">Location</TableHead>
                <TableHead className="text-center">Job seeking</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-gray-500 py-8">
                    No students match these filters.
                  </TableCell>
                </TableRow>
              )}
              {students.map((student) => (
                <TableRow key={student.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Avatar
                        alt={`${student.users?.first_name || ''} ${student.users?.last_name || ''}`}
                        sx={{ width: 32, height: 32, fontSize: '0.875rem' }}
                        src={student.users?.avatar}
                        className='bg-linear-to-br from-blue-500 to-purple-500'
                      >
                        {student.users?.first_name?.[0]}{student.users?.last_name?.[0]}
                      </Avatar>
                      <span>{student.users?.first_name} {student.users?.last_name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-gray-600">{student.users?.email}</TableCell>
                  <TableCell className="text-gray-600 text-center">{student.phone_number || 'N/A'}</TableCell>
                  <TableCell className="text-gray-600 text-center">{student.location || 'N/A'}</TableCell>
                  <TableCell className="text-center">
                    {student.open_for_opportunities === true ? (
                      <Badge className="bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1">Open</Badge>
                    ) : (
                      <span className="text-gray-400 text-sm">Hidden</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge className={`${student.users?.is_active ? 'bg-green-400 text-white border-2 border-accent-green/50' : 'bg-gray-100'} px-4 py-1`}>
                      {student.users?.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="Actions">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="bg-white" align="end">
                        <DropdownMenuItem asChild>
                          <Link to={`/students/${student.id}`} state={{ userId: student.user_id }}>
                            <Eye className="w-4 h-4 mr-2" />
                            View Details
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => openEdit(student)}>
                          <Edit className="w-4 h-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className={student.users?.is_active ? 'text-red-600' : 'text-green-700'}
                          onClick={() => toggleActive(student)}
                        >
                          {student.users?.is_active ? <UserX className="w-4 h-4 mr-2" /> : <UserCheck className="w-4 h-4 mr-2" />}
                          {student.users?.is_active ? 'Deactivate' : 'Activate'}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <Pagination align="end"
        current={currentPage}
        total={pagination?.total ?? 0}
        pageSize={pageSize}
        onChange={
          (newPage, newPageSize) => {
            setCurrentPage(newPage)
            setPageSize(newPageSize)
          }
        }
      />

      <Modal
        title="Edit student"
        open={!!editing}
        onCancel={() => setEditing(null)}
        onOk={saveEdit}
        okText="Save"
        confirmLoading={saving}
        centered
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">
            First name
            <AntInput value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
          </label>
          <label className="text-sm">
            Last name
            <AntInput value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
          </label>
          <label className="text-sm">
            Phone
            <AntInput value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} />
          </label>
          <label className="text-sm">
            Location (province)
            <AntInput value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </label>
          <label className="col-span-2 flex items-center justify-between text-sm border rounded-lg px-3 py-2">
            Open to job opportunities (visible to employers)
            <Switch
              checked={form.open_for_opportunities}
              onChange={(checked) => setForm({ ...form, open_for_opportunities: checked })}
            />
          </label>
        </div>
      </Modal>

      <StudentImportModal open={isImportOpen} onClose={() => setIsImportOpen(false)} onImported={loadStudents} />
    </div>
  );
}
